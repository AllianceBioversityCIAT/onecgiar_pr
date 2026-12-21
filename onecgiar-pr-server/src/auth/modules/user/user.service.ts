import {
  Injectable,
  HttpStatus,
  HttpException,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { DataSource, Brackets, In, Not, QueryRunner, IsNull } from 'typeorm';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { returnFormatUser } from './dto/return-create-user.dto';
import { UserRepository } from './repositories/user.repository';
import { BcryptPasswordEncoder } from '../../utils/bcrypt.util';
import { RoleByUserRepository } from '../role-by-user/RoleByUser.repository';
import { TokenDto } from '../../../shared/globalInterfaces/token.dto';
import {
  HandlersError,
  returnErrorDto,
} from '../../../shared/handlers/error.utils';
import { AuthMicroserviceService } from '../../../shared/microservices/auth-microservice/auth-microservice.service';
import { TemplateRepository } from '../../../api/platform-report/repositories/template.repository';
import { EmailTemplate } from '../../../shared/microservices/email-notification-management/enum/email-notification.enum';
import { UserStatus } from './enum/user-status.enum';
import * as handlebars from 'handlebars';
import { ActiveDirectoryService } from '../../services/active-directory.service';
import { EmailNotificationManagementService } from '../../../shared/microservices/email-notification-management/email-notification-management.service';
import { ChangeUserStatusDto } from './dto/change-user-status.dto';
import { ROLE_IDS } from './constants/roles';
import { ClarisaInitiativesRepository } from '../../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { RoleRepository } from '../role/Role.repository';
import { Role } from '../role/entities/role.entity';
import { RoleByUser } from '../role-by-user/entities/role-by-user.entity';
import { ClarisaInitiative } from '../../../clarisa/clarisa-initiatives/entities/clarisa-initiative.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { VersionRepository } from '../../../api/versioning/versioning.repository';
import { GlobalParameterRepository } from '../../../api/global-parameter/repositories/global-parameter.repository';
import { ClarisaCentersRepository } from '../../../clarisa/clarisa-centers/clarisa-centers.repository';
import { ClarisaCenter } from '../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { RoleLevelId } from '../role/role-level-id.enum';
import { GlobalParameterCacheService } from '../../../shared/services/cache/global-parameter-cache.service';
import { parseOtpAllowedDomains } from '../../utils/otp-shared.util';

// @akili-spec changes/cognito-email-otp-login (OTP-T-17, design.md §19.2,
// requirements.md OTP-AC-24) — same global-parameter key `AuthService`'s
// `getOtpAllowedDomains()` reads. Kept as a local constant instead of
// importing it from `auth.service.ts` to avoid a module-file circular import
// (`auth.service.ts` already imports `UserService`); `AuthService` is not
// imported here either, for the same reason.
const OTP_ALLOWED_EMAIL_DOMAINS_PARAM = 'OTP_ALLOWED_EMAIL_DOMAINS';

@Injectable()
export class UserService {
  private readonly _logger: Logger = new Logger(UserService.name);
  private readonly cgiarRegex: RegExp = /@cgiar\.org/i;

  constructor(
    @InjectRepository(User)
    private readonly _userRepository: UserRepository,
    private readonly _customUserRespository: UserRepository,
    private readonly _roleByUserRepository: RoleByUserRepository,
    private readonly _bcryptPasswordEncoder: BcryptPasswordEncoder,
    private readonly _handlersError: HandlersError,
    private readonly _awsCognitoService: AuthMicroserviceService,
    private readonly _templateRepository: TemplateRepository,
    private readonly activeDirectoryService: ActiveDirectoryService,
    private readonly _emailNotificationManagementService: EmailNotificationManagementService,
    private readonly clarisaInitiativesRepository: ClarisaInitiativesRepository,
    private readonly _roleRepository: RoleRepository,
    private readonly _versionRepository: VersionRepository,
    private readonly _globalParametersRepository: GlobalParameterRepository,
    private readonly clarisaCentersRepository: ClarisaCentersRepository,
    private readonly _globalParameterCacheService: GlobalParameterCacheService,

    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Create a new user with complete information
   * @param createUserDto User information
   * @param token User token
   * @param options.skipCgiarAdLookup When true, CGIAR users are created without validating against Active Directory (e.g. for bilateral API)
   * @param options.skipAllEmails When true, no confirmation/welcome/validation emails are sent (e.g. for bilateral API)
   * @param options.skipCognitoRegistration When true, non-CGIAR users are created in PRMS only (no auth microservice call, no confirmation email)
   */
  async createFull(
    createUserDto: CreateUserDto,
    token: number,
    options?: {
      skipCgiarAdLookup?: boolean;
      skipAllEmails?: boolean;
      skipCognitoRegistration?: boolean;
    },
  ): Promise<returnFormatUser | returnErrorDto> {
    try {
      await this.validateUserInput(createUserDto);

      const exists = await this.findOneByEmail(createUserDto.email);
      if (exists.response) {
        throw {
          response: {},
          message: 'The user already exists in the system',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      let shouldSendConfirmationEmail = !options?.skipAllEmails;

      if (createUserDto.is_cgiar) {
        if (options?.skipCgiarAdLookup) {
          createUserDto.first_name = createUserDto.first_name || '(no name)';
          createUserDto.last_name = createUserDto.last_name || '(external)';
          // Only default to guest (2) when role_platform was not explicitly sent
          if (!createUserDto.role_platform) {
            createUserDto.role_platform = 2;
          }
        } else {
          shouldSendConfirmationEmail =
            await this.handleCgiarUser(createUserDto);
        }
      } else {
        shouldSendConfirmationEmail = await this.registerExternalUser(
          createUserDto,
          options,
        );
      }

      const savedUser = await this.saveUserToDB(createUserDto, token);
      if (shouldSendConfirmationEmail) {
        await this.sendAccountConfirmationEmail(createUserDto);
      }

      return savedUser;
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  /**
   * @akili-spec changes/cognito-email-otp-login (Sonar S3776 cleanup — extracted
   * unmodified from `createFull` to bring its cognitive complexity under the
   * threshold; behaviour, comments and outcomes are unchanged).
   *
   * Handles registration for a non-CGIAR ("external") user: PRMS-side
   * validation, then the OTP-domain-skip vs. Cognito-registration decision
   * that determines whether the confirmation/welcome email should be sent.
   * @param createUserDto User information
   * @param options.skipAllEmails When true, no confirmation/welcome/validation emails are sent
   * @returns Whether the caller should send the account confirmation email
   */
  private async registerExternalUser(
    createUserDto: CreateUserDto,
    options?: { skipAllEmails?: boolean; skipCognitoRegistration?: boolean },
  ): Promise<boolean> {
    let shouldSendConfirmationEmail = !options?.skipAllEmails;

    await this.handleNonCgiarUser(createUserDto);

    // @akili-spec bugfix/itsm-2578-bilateral-external-user (BEU-FR-1, DD-1) —
    // PRMS-only creation: no allow-list read, no auth microservice call and
    // no confirmation email.
    if (options?.skipCognitoRegistration) {
      return false;
    }

    // @akili-spec changes/cognito-email-otp-login (OTP-T-17, design.md
    // §19.2, requirements.md OTP-AC-24) — a center user whose email
    // domain is allow-listed for the PRMS-handled OTP sign-in must not
    // be registered in Cognito nor receive the temporary-password /
    // welcome email; the PRMS user + roles are still created by the caller.
    const domain = createUserDto.email?.split('@').pop()?.toLowerCase();
    const otpAllowedDomains = await this.getOtpAllowedDomainsSafe();

    if (domain && otpAllowedDomains.includes(domain)) {
      this._logger.log('otp_domain_skip_cognito');
      shouldSendConfirmationEmail = false;
    } else {
      const cognitoSendsEmail = await this.registerInCognitoIfNeeded(
        createUserDto,
        options?.skipAllEmails,
      );
      if (!options?.skipAllEmails && cognitoSendsEmail === false) {
        shouldSendConfirmationEmail = false;
      }
    }

    return shouldSendConfirmationEmail;
  }

  /**
   * Validate user input for creating a new user
   * @param createUserDto User information
   */
  private async validateUserInput(createUserDto: CreateUserDto): Promise<void> {
    const isCgiarEmail = this.cgiarRegex.test(createUserDto.email);
    if (!createUserDto.is_cgiar && isCgiarEmail) {
      throw {
        response: {},
        message: 'Non-CGIAR user cannot have a CGIAR email address',
        status: HttpStatus.BAD_REQUEST,
      };
    }
  }

  /**
   * Handle CGIAR user creation
   * @param createUserDto User information
   */
  private async handleCgiarUser(
    createUserDto: CreateUserDto,
  ): Promise<boolean> {
    try {
      if (!this.cgiarRegex.test(createUserDto.email)) {
        throw new HttpException(
          'The user does not have a CGIAR email address.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const userFromAD = await this.activeDirectoryService.getUserDetails(
        createUserDto.email,
      );

      if (!userFromAD) {
        throw new NotFoundException(
          'No information was found for this CGIAR user.',
        );
      }

      createUserDto.first_name = userFromAD.givenName || 'CGIAR';
      createUserDto.last_name = userFromAD.sn || 'User';

      // Only default to guest (2) when role_platform was not explicitly sent
      if (!createUserDto.role_platform) {
        createUserDto.role_platform = 2;
      }

      return true;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        'Unexpected error while handling CGIAR user.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private async handleNonCgiarUser(
    createUserDto: CreateUserDto,
  ): Promise<void> {
    if (!createUserDto.first_name || !createUserDto.last_name) {
      throw new BadRequestException(
        'Some fields contain errors or are incomplete. Please review your input.',
      );
    }
    createUserDto.role_platform = 2;
  }

  /**
   * Center path (email OTP) allow-list, read for the admin-registration guard
   * (OTP-T-17). Reads `OTP_ALLOWED_EMAIL_DOMAINS` straight through
   * `GlobalParameterCacheService` (no bespoke cache, same parsing rule as
   * `AuthService.getOtpAllowedDomains()` via `parseOtpAllowedDomains`).
   * An empty or unreadable parameter is treated as "no allow-list" — never
   * throws, so a cache/DB hiccup cannot block admin user creation.
   */
  private async getOtpAllowedDomainsSafe(): Promise<string[]> {
    try {
      const rawValue = await this._globalParameterCacheService.getParam(
        OTP_ALLOWED_EMAIL_DOMAINS_PARAM,
      );
      return parseOtpAllowedDomains(rawValue);
    } catch {
      return [];
    }
  }

  private async registerInCognitoIfNeeded(
    createUserDto: CreateUserDto,
    skipWelcomeEmail?: boolean,
  ): Promise<boolean> {
    const cognitoPayload: Record<string, unknown> = {
      username: createUserDto.email,
      email: createUserDto.email,
      firstName: createUserDto.first_name,
      lastName: createUserDto.last_name,
    };

    if (skipWelcomeEmail) {
      cognitoPayload.skipWelcomeEmail = true;
    } else {
      const templateDB = await this._templateRepository.findOne({
        where: { name: EmailTemplate.ACCOUNT_CONFIRMATION },
      });

      if (!templateDB) {
        throw new Error('Email template ACCOUNT_CONFIRMATION not found');
      }

      const template = handlebars.compile(templateDB.template);
      const assignedRolesMessage = await this.buildAssignedRolesMessage(
        createUserDto.role_assignments,
      );

      const templateData: Record<string, any> = {
        logoUrl: '{{logoUrl}}',
        appName: '{{appName}}',
        firstName: '{{firstName}}',
        lastName: '{{lastName}}',
        tempPassword: '{{tempPassword}}',
        email: '{{email}}',
        appUrl: '{{appUrl}}',
        supportEmail: '{{supportEmail}}',
        senderName: '{{senderName}}',
      };
      if (
        createUserDto.role_assignments &&
        createUserDto.role_assignments.length > 0
      ) {
        templateData.assignedRolesSummary = assignedRolesMessage;
      }

      const htmlString = template(templateData);

      cognitoPayload.emailConfig = {
        sender_email: process.env.EMAIL_SENDER,
        sender_name: 'PRMS Team',
        welcome_subject:
          'Welcome to the PRMS Reporting Tool – Your Account Details',
        app_name: 'PRMS Reporting Tool',
        app_url: 'https://reporting.cgiar.org/',
        support_email: 'PRMSTechSupport@cgiar.org',
        logo_url:
          'https://prms-file-storage.s3.amazonaws.com/email-images/Email_PRMS_Header.svg',
        welcome_html_template: htmlString,
      };
    }

    try {
      await this._awsCognitoService.createUser(
        cognitoPayload as Parameters<AuthMicroserviceService['createUser']>[0],
      );
      return false;
    } catch (error) {
      const isUserExistsError =
        error?.name === 'UsernameExistsException' ||
        error?.message?.includes('exists');

      if (!isUserExistsError) {
        throw {
          response: { error },
          message: 'Error while creating user',
          status: HttpStatus.INTERNAL_SERVER_ERROR,
        };
      }

      return true;
    }
  }

  private async saveUserToDB(
    dto: CreateUserDto | ChangeUserStatusDto | UpdateUserDto,
    userId: number,
    changeStatus?: boolean,
    rbu_id?: number,
  ): Promise<returnFormatUser> {
    const cleanEmail = dto.email?.trim().toLowerCase();
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await this._userRepository.findOne({
        where: { email: cleanEmail },
      });

      const currentUser = await this._userRepository.findOne({
        where: { id: userId },
      });

      const adminUser = await this._userRepository.findOne({
        where: { email: 'admin@prms.pr' },
      });

      if (dto.role_assignments?.length) {
        const seenEntities = new Set<number>();
        for (const assignment of dto.role_assignments) {
          if (seenEntities.has(assignment.entity_id)) {
            throw new BadRequestException(
              `Each user can only have one role per entity.`,
            );
          }
          seenEntities.add(assignment.entity_id);
        }
      }

      if ('center_assignments' in dto && dto.center_assignments?.length) {
        const seenCenters = new Set<string>();
        for (const assignment of dto.center_assignments) {
          if (seenCenters.has(assignment.center_id)) {
            throw new BadRequestException(
              `Each user can only have one role per center.`,
            );
          }
          seenCenters.add(assignment.center_id);
        }
      }

      dto.created_by = currentUser?.id || adminUser?.id;
      dto.last_updated_by = currentUser?.id || adminUser?.id;

      let newUser: User;

      if (user) {
        await queryRunner.manager.update(User, user.id, {
          active: changeStatus ? true : user.active,
          last_updated_by: currentUser?.id,
        });

        newUser = await queryRunner.manager.findOneByOrFail(User, {
          id: user.id,
        });
      } else {
        dto.email = cleanEmail;
        dto.created_by = currentUser?.id || null;
        dto.last_updated_by = currentUser?.id || null;

        newUser = await queryRunner.manager.save(User, dto);
      }

      const idRoleByUser = await queryRunner.manager.findOne(RoleByUser, {
        where: { user: newUser.id },
      });

      const hasInitiativeAssignments = (dto.role_assignments?.length ?? 0) > 0;
      const hasCenterAssignments =
        'center_assignments' in dto &&
        (dto.center_assignments?.length ?? 0) > 0;

      if (!hasInitiativeAssignments && idRoleByUser) {
        await queryRunner.manager.update(
          RoleByUser,
          {
            user: newUser.id,
            initiative_id: Not(IsNull()),
            active: true,
          },
          { active: false, last_updated_by: currentUser?.id },
        );
      }

      if (!hasCenterAssignments && idRoleByUser) {
        await queryRunner.manager.update(
          RoleByUser,
          {
            user: newUser.id,
            center_id: Not(IsNull()),
            active: true,
          },
          { active: false, last_updated_by: currentUser?.id },
        );
      }

      if (
        !hasInitiativeAssignments &&
        !hasCenterAssignments &&
        !dto.role_platform &&
        idRoleByUser
      ) {
        await queryRunner.manager.update(
          RoleByUser,
          { user: newUser.id },
          { active: false, last_updated_by: currentUser?.id },
        );
      }

      if (dto.role_platform) {
        await this.updatePlatformRoles(
          queryRunner,
          newUser.id,
          currentUser.id,
          dto.role_platform,
        );
      }

      const hasAssignments = hasInitiativeAssignments;
      if (hasAssignments) {
        await this.validateAndAssignRoles(
          queryRunner,
          dto.role_assignments,
          newUser,
          currentUser,
        );
      }

      if (hasCenterAssignments && 'center_assignments' in dto) {
        await this.validateAndAssignCenterRoles(
          queryRunner,
          dto.center_assignments,
          newUser,
          currentUser,
        );
      }

      await queryRunner.commitTransaction();
      return this.buildSuccessResponse(newUser, changeStatus, rbu_id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async updatePlatformRoles(
    queryRunner: QueryRunner,
    userId: number,
    currentUserId: number,
    rolePlatform: number,
  ) {
    const rolesPlat = await queryRunner.manager.find(RoleByUser, {
      where: {
        user: userId,
        active: true,
        role: In([ROLE_IDS.ADMIN, ROLE_IDS.GUEST]),
        initiative_id: IsNull(),
        action_area_id: IsNull(),
        center_id: IsNull(),
      },
    });

    if (rolesPlat.length) {
      for (const role of rolesPlat) {
        await queryRunner.manager.save(RoleByUser, {
          ...role,
          role: rolePlatform,
          last_updated_by: currentUserId,
        });
      }
    } else {
      await queryRunner.manager.save(RoleByUser, {
        user: userId,
        role: rolePlatform,
        initiative_id: null,
        action_area_id: null,
        center_id: null,
        created_by: currentUserId,
        last_updated_by: currentUserId,
      });
    }
  }

  private async validateAndAssignRoles(
    queryRunner: QueryRunner,
    assignments: any[],
    user: User,
    currentUser: User,
  ) {
    for (const { role_id, entity_id, rbu_id, force_swap } of assignments) {
      if (!entity_id) {
        throw new BadRequestException(
          'An entity must be selected for the assigned role.',
        );
      }

      const existingAssignment = await queryRunner.manager.findOne(RoleByUser, {
        where: { user: user.id, initiative_id: entity_id, active: true },
      });

      if (
        existingAssignment &&
        Number(existingAssignment.role) === Number(role_id)
      ) {
        continue;
      }

      const hadNonMemberRolePreviously =
        !!existingAssignment &&
        Number(existingAssignment.role) !== ROLE_IDS.MEMBER;
      const roleByUserId = rbu_id ?? existingAssignment?.id;

      if (existingAssignment && !roleByUserId) {
        throw new BadRequestException(
          `The user already has a role in the selected entity.`,
        );
      }

      const entity = await queryRunner.manager.findOne(ClarisaInitiative, {
        where: { id: entity_id, active: true },
        relations: ['obj_portfolio'],
      });

      const isExternal = !user?.is_cgiar;

      const isInvalidExternalRole = isExternal && role_id !== ROLE_IDS.MEMBER;
      if (isInvalidExternalRole) {
        throw new BadRequestException(
          `External users can only be assigned the "Member" role.`,
        );
      }

      if (!hadNonMemberRolePreviously) {
        const activeVersions = await this._versionRepository.find({
          where: { is_active: true, status: true },
          select: { id: true, portfolio_id: true, app_module_id: true },
        });

        const activePortfolioIds = new Set(
          (activeVersions || [])
            .map((v) => v?.portfolio_id)
            .filter((pid): pid is number => typeof pid === 'number'),
        );

        const entityPortfolioId =
          entity?.portfolio_id ?? entity?.obj_portfolio?.id;

        const isInAnyOpenPhase = activePortfolioIds.has(
          Number(entityPortfolioId),
        );
        if (!isInAnyOpenPhase && role_id !== ROLE_IDS.MEMBER) {
          throw new BadRequestException(
            `Only "Member" role is allowed in portfolios without an open phase.`,
          );
        }
      }

      const isLeadRole =
        role_id === ROLE_IDS.LEAD || role_id === ROLE_IDS.COLEAD;
      if (isLeadRole) {
        await this.handleLeadRole(
          queryRunner,
          entity_id,
          role_id,
          force_swap,
          currentUser,
          user.id,
        );
      }

      await queryRunner.manager.save(RoleByUser, {
        id: roleByUserId,
        role: role_id,
        user: user.id,
        initiative_id: entity_id,
        active: true,
        created_by: currentUser.id,
        last_updated_by: currentUser.id,
      });
    }
  }

  private async validateAndAssignCenterRoles(
    queryRunner: QueryRunner,
    assignments: { center_id: string }[],
    user: User,
    currentUser: User,
  ) {
    for (const { center_id } of assignments) {
      if (!center_id) {
        throw new BadRequestException(
          'A center must be selected for the Center User role.',
        );
      }

      const existingAssignment = await queryRunner.manager.findOne(RoleByUser, {
        where: { user: user.id, center_id, active: true },
      });

      if (
        existingAssignment &&
        Number(existingAssignment.role) === ROLE_IDS.CENTER_USER
      ) {
        continue;
      }

      if (existingAssignment) {
        throw new BadRequestException(
          `The user already has a role in the selected center.`,
        );
      }

      const centerUserRole = await queryRunner.manager.findOne(Role, {
        where: { id: ROLE_IDS.CENTER_USER, active: true },
      });

      if (!centerUserRole) {
        throw new BadRequestException(
          'Center User role is not configured in the system. Run migration SeedCenterUserRole.',
        );
      }

      const center = await queryRunner.manager.findOne(ClarisaCenter, {
        where: { code: center_id },
      });

      if (!center) {
        throw new BadRequestException(
          `Center ${center_id} was not found or is inactive.`,
        );
      }

      await queryRunner.manager.save(RoleByUser, {
        role: ROLE_IDS.CENTER_USER,
        user: user.id,
        center_id,
        initiative_id: null,
        action_area_id: null,
        active: true,
        created_by: currentUser.id,
        last_updated_by: currentUser.id,
      });
    }
  }

  private async handleLeadRole(
    queryRunner: QueryRunner,
    entity_id: number,
    role_id: number,
    force_swap: boolean,
    currentUser: User,
    updatedUserId: number,
  ) {
    const existingLead = await queryRunner.manager.findOne(RoleByUser, {
      where: { initiative_id: entity_id, role: role_id, active: true },
      relations: ['obj_user', 'obj_initiative'],
    });

    if (existingLead) {
      if (existingLead.user === updatedUserId) {
        return;
      }

      if (!force_swap) {
        this.throwIfLeadAlreadyAssigned(existingLead, role_id);
      }

      if (force_swap) {
        await queryRunner.manager.update(RoleByUser, existingLead.id, {
          role: ROLE_IDS.COORDINATOR,
          last_updated_by: currentUser.id,
        });
      }
    }
  }

  private throwIfLeadAlreadyAssigned(
    existingLead: RoleByUser,
    role_id: number,
  ): void {
    const leadType = role_id === ROLE_IDS.LEAD ? 'Lead' : 'Co-Lead';
    const { official_code } = existingLead.obj_initiative;
    const { first_name, last_name, email } = existingLead.obj_user;

    throw new ConflictException(
      `The entity ${official_code} already has a ${leadType} assigned: ` +
        `${first_name} ${last_name} – ${email}. ` +
        `If you continue, the other user will be set as a Coordinator. Do you want to continue?`,
    );
  }

  private buildSuccessResponse(
    user: User,
    changeStatus?: boolean,
    rbu_id?: number,
  ): returnFormatUser {
    if (changeStatus) {
      return {
        response: { id: user.id, email: user.email },
        message: user.is_cgiar
          ? 'CGIAR user activated successfully'
          : 'External user activated successfully',
        status: HttpStatus.OK,
      };
    } else if (rbu_id) {
      return {
        response: { id: user.id, email: user.email },
        message: 'Roles saved successfully',
        status: HttpStatus.OK,
      };
    } else {
      return {
        response: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
        } as User,
        message: 'The user has been successfully created',
        status: HttpStatus.CREATED,
      };
    }
  }

  private async sendAccountConfirmationEmail(
    createUserDto: CreateUserDto,
  ): Promise<void> {
    const confirmationTemplateDB = await this._templateRepository.findOne({
      where: { name: EmailTemplate.ACCOUNT_CONFIRMATION },
    });

    if (!confirmationTemplateDB) {
      throw new Error('Email template ACCOUNT_CONFIRMATION not found');
    }

    const compiledTemplate = handlebars.compile(
      confirmationTemplateDB.template,
    );

    const assignedRolesMessage = await this.buildAssignedRolesMessage(
      createUserDto.role_assignments,
    );

    const emailData: Record<string, any> = {
      logoUrl:
        'https://prms-file-storage.s3.amazonaws.com/email-images/Email_PRMS_Header.png',
      appName: 'PRMS Reporting Tool',
      firstName: createUserDto.first_name,
      lastName: createUserDto.last_name,
      email: createUserDto.email,
      appUrl: 'https://reporting.cgiar.org/',
      supportEmail: 'PRMSTechSupport@cgiar.org',
      senderName: 'PRMS Team',
      isCgiar: createUserDto.is_cgiar,
    };
    if (
      createUserDto.role_assignments &&
      createUserDto.role_assignments.length > 0
    ) {
      emailData.assignedRolesSummary = assignedRolesMessage;
    }

    this._emailNotificationManagementService.sendEmail({
      from: {
        email: process.env.EMAIL_SENDER,
        name: 'PRMS Reporting Tool -',
      },
      emailBody: {
        subject: 'Welcome to the PRMS Reporting Tool – Your Account Details',
        to: [createUserDto.email],
        cc: [],
        bcc: '',
        message: {
          text: 'Account creation confirmation',
          socketFile: compiledTemplate(emailData),
        },
      },
    });
  }

  private async buildAssignedRolesMessage(
    roleAssignments: { entity_id: number; role_id: number }[] | undefined,
  ): Promise<string> {
    const [entities = [], roles = []] = await Promise.all([
      this.clarisaInitiativesRepository.find(),
      this._roleRepository.find(),
    ]);

    const entityMap = new Map(entities.map((e) => [e.id, e]));
    const roleMap = new Map(roles.map((r) => [r.id, r]));

    if (roleAssignments?.length > 0) {
      const assignmentsDetails: string[] = [];

      for (const assignment of roleAssignments) {
        const entity = entityMap.get(assignment.entity_id);
        const role = roleMap.get(assignment.role_id);

        if (entity && role) {
          assignmentsDetails.push(
            `${role.description} in ${entity.official_code}, `,
          );
        }
      }

      if (assignmentsDetails.length > 0) {
        return assignmentsDetails.join('');
      }
    }

    return 'No roles assigned.';
  }

  async findAll(): Promise<returnFormatUser | returnErrorDto> {
    try {
      const user: User[] = await this._userRepository.find({
        select: [
          'id',
          'first_name',
          'last_name',
          'email',
          'is_cgiar',
          'last_login',
          'active',
          'created_by',
          'created_date',
          'last_updated_by',
          'last_updated_date',
        ],
      });
      return {
        response: user,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async getAllUsers() {
    try {
      const query = ` SELECT  
        first_name AS "firstName",
        last_name AS "lastName",
        email AS "emailAddress",
        CASE 
            WHEN is_cgiar = 1 THEN 'Yes'
            ELSE 'No'
        END AS "cgIAR",
        CASE 
            WHEN active = 1 THEN 'Active'
            ELSE 'Inactive'
        END AS "userStatus",
        created_date AS "userCreationDate"
      FROM 
        users
      ORDER BY 
        created_date DESC;`;
      const user: User[] = await this._userRepository.query(query);
      return {
        response: user,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async searchUsers(filters: {
    user?: string;
    cgIAR?: 'Yes' | 'No';
    status?: 'Active' | 'Inactive' | 'Read Only';
    entityIds?: number[];
    platformRoleIds?: number[];
    reportingRoleIds?: number[];
  }) {
    try {
      const {
        user,
        cgIAR,
        status,
        entityIds,
        platformRoleIds,
        reportingRoleIds,
      } = filters;
      const query = this._userRepository
        .createQueryBuilder('users')
        .leftJoin(
          'role_by_user',
          'rbu',
          'rbu.user = users.id AND rbu.active = 1',
        )
        .leftJoin('clarisa_initiatives', 'ent', 'ent.id = rbu.initiative_id')
        .leftJoin('clarisa_center', 'cc', 'cc.code = rbu.center_id')
        .leftJoin('clarisa_institutions', 'ci', 'ci.id = cc.institutionId')
        .leftJoin('role', 'rol', 'rol.id = rbu.role')
        .leftJoin('role_levels', 'rlvl', 'rol.role_level_id = rlvl.id')
        .leftJoin(User, 'creator', 'creator.id = users.created_by')
        .select([
          'users.first_name AS "firstName"',
          'users.last_name AS "lastName"',
          'users.email AS "emailAddress"',
          `CASE WHEN users.is_cgiar = 1 THEN 'Yes' ELSE 'No' END AS "cgIAR"`,
          `MAX(CASE WHEN rol.role_level_id = 1 THEN rol.description ELSE NULL END) AS "appRole"`,
          `
          CASE 
            WHEN users.active = 1 THEN 'Active'
            ELSE 'Inactive'
          END AS "userStatus"
          `,
          'users.created_date AS "userCreationDate"',
          `
          GROUP_CONCAT(
            DISTINCT CASE
              WHEN rbu.initiative_id IS NOT NULL
              THEN CONCAT(ent.official_code, ' - ', rol.description)
              ELSE NULL
            END
            ORDER BY ent.official_code SEPARATOR ', '
          ) AS "entities"
          `,
          `
          GROUP_CONCAT(
            DISTINCT CASE
              WHEN rbu.center_id IS NOT NULL
              THEN CONCAT(
                COALESCE(ci.acronym, rbu.center_id),
                ' - ',
                rol.description
              )
              ELSE NULL
            END
            ORDER BY rbu.center_id SEPARATOR ', '
          ) AS "centers"
          `,
          'creator.first_name AS "createdByFirstName"',
          'creator.last_name AS "createdByLastName"',
          'creator.email AS "createdByEmail"',
        ])
        .groupBy('users.id');

      if (user && user.trim() !== '') {
        const keywords = user.trim().split(/\s+/);

        query.andWhere(
          new Brackets((qb) => {
            if (keywords.length === 1) {
              const word = `%${keywords[0]}%`;

              qb.where('users.first_name LIKE :word', { word })
                .orWhere('users.last_name LIKE :word', { word })
                .orWhere('users.email LIKE :word', { word });
            } else {
              const first = `%${keywords[0]}%`;
              const last = `%${keywords[1]}%`;

              qb.where(
                '(users.first_name LIKE :firstName AND users.last_name LIKE :lastName)',
                {
                  firstName: first,
                  lastName: last,
                },
              ).orWhere(
                '(users.first_name LIKE :lastName2 AND users.last_name LIKE :firstName2)',
                {
                  firstName2: last,
                  lastName2: first,
                },
              );

              const firstTwo = `%${keywords.slice(0, 2).join(' ')}%`;
              qb.orWhere('users.first_name LIKE :firstTwo', { firstTwo });

              if (keywords.length >= 3) {
                const firstThree = `%${keywords.slice(0, 3).join(' ')}%`;
                qb.orWhere('users.first_name LIKE :firstThree', { firstThree });
              }
            }

            const yearRegex = /^\d{4}$/;
            const yearMonthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
            const fullDateRegex = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;

            if (fullDateRegex.test(user)) {
              qb.orWhere('DATE(users.created_date) = :dateCondition', {
                dateCondition: user,
              });
            } else if (yearMonthRegex.test(user)) {
              const [year, month] = user.split('-').map(Number);
              const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
              const endDate = new Date(year, month, 0)
                .toISOString()
                .split('T')[0];

              qb.orWhere('users.created_date BETWEEN :startDate AND :endDate', {
                startDate: startDate + ' 00:00:00',
                endDate: endDate + ' 23:59:59',
              });
            } else if (yearRegex.test(user)) {
              const startDate = `${user}-01-01`;
              const endDate = `${user}-12-31`;

              qb.orWhere('users.created_date BETWEEN :startDate AND :endDate', {
                startDate: startDate + ' 00:00:00',
                endDate: endDate + ' 23:59:59',
              });
            }
          }),
        );
      }

      if (cgIAR) {
        query.andWhere('users.is_cgiar = :isCgiar', {
          isCgiar: cgIAR.toLowerCase() === 'yes' ? 1 : 0,
        });
      }

      if (entityIds && entityIds.length > 0) {
        query.andWhere(
          (qb) => {
            const subQuery = qb
              .subQuery()
              .select('rbu_sub.user')
              .from('role_by_user', 'rbu_sub')
              .where('rbu_sub.initiative_id IN (:...entityIds)')
              .andWhere('rbu_sub.active = 1')
              .getQuery();
            return 'users.id IN ' + subQuery;
          },
          { entityIds },
        );
      }

      /**
       * P2-2043 - Platform role.
       *
       * The Application-level role is what the SELECT already exposes as `appRole`, but that column
       * is a MAX() over the grouped rows, so it cannot be filtered in a WHERE. The subquery matches
       * the same thing at row level instead: an ACTIVE role_by_user row whose role sits at the
       * Application level and is one of the selected ones.
       */
      if (platformRoleIds && platformRoleIds.length > 0) {
        query.andWhere(
          (qb) => {
            const subQuery = qb
              .subQuery()
              .select('rbu_plat.user')
              .from('role_by_user', 'rbu_plat')
              .innerJoin('role', 'rol_plat', 'rol_plat.id = rbu_plat.role')
              .where('rbu_plat.role IN (:...platformRoleIds)')
              .andWhere('rol_plat.role_level_id = :platformLevelId')
              .andWhere('rbu_plat.active = 1')
              .getQuery();
            return 'users.id IN ' + subQuery;
          },
          { platformRoleIds, platformLevelId: RoleLevelId.APPLICATION },
        );
      }

      /**
       * P2-2043 - Reporting role.
       *
       * Initiative-level roles are held per entity, so a user can hold several. This matches users
       * holding AT LEAST ONE of the selected roles, which is how the Entity filter right above
       * behaves and what the chips in the UI say ("Reporting role: Lead, Member" reads as either).
       */
      if (reportingRoleIds && reportingRoleIds.length > 0) {
        query.andWhere(
          (qb) => {
            const subQuery = qb
              .subQuery()
              .select('rbu_rep.user')
              .from('role_by_user', 'rbu_rep')
              .innerJoin('role', 'rol_rep', 'rol_rep.id = rbu_rep.role')
              .where('rbu_rep.role IN (:...reportingRoleIds)')
              .andWhere('rol_rep.role_level_id = :reportingLevelId')
              .andWhere('rbu_rep.active = 1')
              .getQuery();
            return 'users.id IN ' + subQuery;
          },
          { reportingRoleIds, reportingLevelId: RoleLevelId.INITIATIVE },
        );
      }

      query
        .groupBy('users.id')
        .addGroupBy('users.first_name')
        .addGroupBy('users.last_name')
        .addGroupBy('users.email')
        .addGroupBy('users.is_cgiar')
        .addGroupBy('users.active')
        .addGroupBy('users.created_date')
        .addGroupBy('creator.first_name')
        .addGroupBy('creator.last_name')
        .addGroupBy('creator.email');

      if (status) {
        query.having(`userStatus = :status`, { status });
      }

      query.orderBy('userCreationDate', 'DESC');

      const usersResp: User[] = await query.getRawMany();

      const users = usersResp.map((user: any) => ({
        ...user,
        entities: user.entities
          ? user.entities.split(', ').map((code: string) => code.trim())
          : [],
        centers: user.centers
          ? user.centers.split(', ').map((code: string) => code.trim())
          : [],
      }));

      if (users.length === 0) {
        return {
          response: [],
          message: 'No users match the entered criteria',
          status: HttpStatus.NOT_FOUND,
        };
      }
      return {
        response: users,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async findOne(id: number): Promise<returnFormatUser | returnErrorDto> {
    try {
      const user: User = await this._userRepository.findOne({
        where: { id: id },
      });

      if (!user) {
        throw new HttpException('User Not found', HttpStatus.NOT_FOUND);
      }

      return {
        response: user,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async findOneByEmail(
    email: string,
  ): Promise<returnFormatUser | returnErrorDto> {
    try {
      const user: User = await this._customUserRespository.findOne({
        where: { email: email },
      });
      return {
        response: user,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async findInitiativeByUserId(
    userId: number,
  ): Promise<returnErrorDto | returnFormatUser> {
    try {
      const initiativeByUser =
        await this._customUserRespository.InitiativeByUser(userId);

      return {
        response: initiativeByUser,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async findCurrentPortfolioByUserId(userId: number) {
    try {
      const activeVersions = await this._versionRepository.find({
        where: { is_active: true, status: true },
        relations: { obj_app_module: true },
        order: { id: 'DESC' },
      });

      const groups: Record<string, any[]> = {};

      for (const v of activeVersions) {
        if (!v?.portfolio_id) continue;

        const modName = (v.obj_app_module?.name || '').toLowerCase();
        const getModuleKey = (
          moduleName: string,
          appModuleId?: number,
        ): string => {
          if (moduleName.includes('ipsr')) {
            return 'ipsr';
          }
          if (moduleName.includes('report')) {
            return 'reporting';
          }
          return `module_${appModuleId ?? 'unknown'}`;
        };

        const key = getModuleKey(modName, v.app_module_id);

        const rbus = await this._roleByUserRepository.find({
          where: {
            user: userId,
            active: true,
            obj_initiative: { active: true, portfolio_id: v.portfolio_id },
          },
          relations: {
            obj_initiative: { obj_cgiar_entity_type: true },
          },
          order: { id: 'ASC' },
        });

        const initiatives = rbus
          .filter((r) => !!r.obj_initiative)
          .map((r) => {
            const ci = r.obj_initiative;
            return {
              initiative_id: ci.id,
              official_code: ci.official_code,
              initiative_name: ci.name,
              short_name: ci.short_name,
              cgiar_entity_type_id: ci.cgiar_entity_type_id,
              portfolio_id: ci.portfolio_id,
              obj_cgiar_entity_type: ci.obj_cgiar_entity_type
                ? {
                    code: ci.obj_cgiar_entity_type.code,
                    name: ci.obj_cgiar_entity_type.name,
                  }
                : null,
            };
          });

        groups[key] = (groups[key] || []).concat(initiatives);
      }

      return {
        response: groups,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async lastPopUpViewed(
    userId: number,
  ): Promise<returnErrorDto | returnFormatUser> {
    try {
      const user: User = await this._userRepository.findOne({
        where: { id: userId },
      });

      if (!user) {
        throw {
          response: {},
          message: 'User Not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      user.last_updated_by = user.id;
      await this._userRepository.save(user);

      return {
        response: user,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async updateUserStatus(
    userEmail: string,
    dto: ChangeUserStatusDto,
    token: TokenDto,
  ): Promise<returnErrorDto | returnFormatUser> {
    const cleanEmail = userEmail?.trim().toLowerCase();

    if (!cleanEmail) {
      throw new BadRequestException('Invalid or missing email');
    }

    const user = await this.findUserWithRelations(cleanEmail);

    const currentUser = await this._userRepository.findOne({
      where: { id: token.id },
    });

    if (dto.activate) {
      if (user.active) {
        return {
          response: { id: user.id, email: user.email },
          message: 'User is already active',
          status: HttpStatus.OK,
        };
      }
      const wasInactive = !user.active;
      user.active = true;
      user.last_updated_by = currentUser?.id;
      await this._userRepository.save(user);

      if (dto.role_platform) {
        const platformRole = this._roleByUserRepository.create({
          user: user.id,
          role: dto.role_platform,
          initiative_id: null,
          active: true,
          created_by: currentUser?.id,
          last_updated_by: currentUser?.id,
        });
        await this._roleByUserRepository.save(platformRole);
      }

      if (
        wasInactive &&
        dto.role_assignments &&
        dto.role_assignments.length > 0
      ) {
        await this.validateAndAssignRoles(
          this.dataSource.createQueryRunner(),
          dto.role_assignments,
          user,
          currentUser,
        );
      }

      const updatedUser = await this.findUserWithRolesAndInitiatives(user.id);

      await this.sendUserStatusChangedEmail({
        user: updatedUser,
        newStatus: UserStatus.ACTIVE,
      });

      return {
        response: { id: user.id, email: user.email },
        message: 'User activated successfully',
        status: HttpStatus.OK,
      };
    } else {
      if (!user.active) {
        return {
          response: { id: user.id, email: user.email },
          message: 'User is already deactivated',
          status: HttpStatus.OK,
        };
      }

      const deactivationResult = await this.deactivateUserCompletely(
        user,
        currentUser,
      );

      const updatedUser = await this.findUserWithRolesAndInitiatives(user.id);
      await this.sendUserStatusChangedEmail({
        user: updatedUser,
        newStatus: UserStatus.INACTIVE,
      });

      return deactivationResult;
    }
  }

  private async findUserWithRolesAndInitiatives(userId: number): Promise<User> {
    const user = await this._userRepository.findOne({
      where: { id: userId },
      relations: [
        'obj_role_by_user',
        'obj_role_by_user.obj_role',
        'obj_role_by_user.obj_initiative',
      ],
    });

    if (!user) {
      throw new NotFoundException(`User with id ${userId} not found`);
    }

    return user;
  }

  private async sendUserStatusChangedEmail(params: {
    user: User;
    newStatus: UserStatus;
  }): Promise<void> {
    const { user, newStatus } = params;

    const templateName = EmailTemplate.STATUS_UPDATE;

    const templateDB = await this._templateRepository.findOne({
      where: { name: templateName },
    });

    if (!templateDB) {
      this._logger.warn(
        `Email template ${templateName} not found. Skipping notification.`,
      );
      return;
    }

    const compiledTemplate = handlebars.compile(templateDB.template);

    const isActivated = newStatus === UserStatus.ACTIVE;

    const new_roles_assigned_per_entity = isActivated
      ? (user.obj_role_by_user
          ?.filter((rbu) => rbu.active && rbu.obj_initiative)
          .map((rbu) => ({
            initiative_code: rbu.obj_initiative.official_code,
            initiative_name: rbu.obj_initiative.short_name,
            role_name: rbu.obj_role?.description ?? '',
          })) ?? [])
      : [];

    console.log(new_roles_assigned_per_entity);

    const emailData = {
      userName: `${user.first_name} ${user.last_name}`.trim(),
      account_activated: isActivated,
      account_deactivated: !isActivated,
      new_roles_assigned_per_entity,
    };

    const technicalTeamEmailsRecord =
      await this._globalParametersRepository.findOne({
        where: { name: 'technical_team_email' },
        select: { value: true },
      });

    this._emailNotificationManagementService.sendEmail({
      from: {
        email: process.env.EMAIL_SENDER,
        name: 'PRMS Reporting Tool -',
      },
      emailBody: {
        subject: `PRMS - Your Account Has Been ${newStatus}`,
        to: [user.email],
        cc: [],
        bcc: technicalTeamEmailsRecord.value,
        message: {
          text: `Your account has been ${newStatus.toLowerCase()}.`,
          socketFile: compiledTemplate(emailData),
        },
      },
    });
  }

  private async deactivateUserCompletely(
    user: User,
    currentUser: User,
  ): Promise<returnErrorDto | returnFormatUser> {
    await this._roleByUserRepository.update(
      { user: user.id },
      { active: false, last_updated_by: currentUser.id },
    );

    user.active = false;
    user.last_updated_by = currentUser.id;
    await this._userRepository.save(user);

    return {
      response: { id: user.id, email: user.email },
      message: 'User deactivated successfully',
      status: HttpStatus.OK,
    };
  }

  private async findUserWithRelations(userEmail: string): Promise<User> {
    const cleanEmail = userEmail.trim().toLowerCase();

    const user = await this._userRepository.findOne({
      where: { email: cleanEmail },
      relations: [
        'obj_role_by_user',
        'obj_role_by_user.obj_role',
        'obj_role_by_user.obj_initiative',
      ],
    });

    if (!user?.email) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private async deactivateCgiarUser(
    user: User,
    currentUser: User,
  ): Promise<returnErrorDto | returnFormatUser> {
    const guestRole = ROLE_IDS.GUEST; //2 is the ID for the Guest role

    await this._roleByUserRepository.update(
      { user: user.id },
      { active: false, last_updated_by: currentUser.id },
    );

    await this._roleByUserRepository.save({
      user: user.id,
      role: guestRole,
      active: true,
      created_by: currentUser.id,
      last_updated_by: currentUser.id,
    });

    return {
      response: { id: user.id, email: user.email },
      message: 'User deactivated successfully',
      status: HttpStatus.OK,
    };
  }

  private async deactivateExternalUser(
    user: User,
    currentUser: User,
  ): Promise<returnErrorDto | returnFormatUser> {
    await this._roleByUserRepository.update(
      { user: user.id },
      { active: false, last_updated_by: currentUser.id },
    );

    user.active = false;
    await this._userRepository.save(user);

    return {
      response: { id: user.id, email: user.email },
      message: 'External user deactivated successfully',
      status: HttpStatus.OK,
    };
  }

  /**
   * Create or update user based on information from the authentication microservice
   * @param userInfo User information from the microservice
   * @returns Created or updated user
   */
  async createOrUpdateUserFromAuthProvider(userInfo: any): Promise<User> {
    const logger = new Logger('createOrUpdateUserFromAuthProvider');

    try {
      if (!userInfo || !userInfo.email) {
        throw new Error('Invalid user information in auth response');
      }

      const email = userInfo.email.toLowerCase().trim();

      logger.log(`Checking if user exists: ${email}`);
      const user = await this._userRepository.findOne({
        where: { email },
        relations: ['obj_role_by_user'],
      });

      if (user && user.active === true) {
        logger.log(`User found in database: ${email}`);
        await this._userRepository.update(
          {
            id: user.id,
            email: user.email,
          },
          {
            last_login: new Date(),
          },
        );
        return user;
      } else if (user && user.active === false) {
        logger.log(`User found but inactive: ${email}`);
        throw new Error('User is inactive. Please contact support.');
      }

      logger.log(`Creating new user from authentication provider: ${email}`);
      const newUser = new User();
      newUser.email = email;
      newUser.first_name =
        userInfo.given_name ?? userInfo.name?.split(' ')[0] ?? 'User';
      newUser.last_name =
        userInfo.family_name ??
        userInfo.name?.split(' ').slice(1).join(' ') ??
        '';
      newUser.is_cgiar = email.endsWith('@cgiar.org');
      newUser.active = true;

      const savedUser = await this._userRepository.save(newUser);
      logger.log(`User created: ${email} (ID: ${savedUser.id})`);

      await this._roleByUserRepository.createGuestRoleForUser(savedUser.id);
      logger.log(`GUEST role assigned to user: ${email}`);

      return this._userRepository.findOne({
        where: { id: savedUser.id },
        relations: ['obj_role_by_user'],
      });
    } catch (error) {
      logger.error(
        `Error creating/updating user: ${error.message}`,
        error.stack,
      );
      throw new Error(`Failed to create or update user: ${error.message}`);
    }
  }

  async updateUserRoles(
    dto: UpdateUserDto,
    token: TokenDto,
  ): Promise<returnFormatUser> {
    const cleanEmail = dto.email?.trim().toLowerCase();

    try {
      const user = await this._userRepository.findOneByOrFail({
        email: cleanEmail,
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      const existingRoles = await this._roleByUserRepository.find({
        where: {
          user: user.id,
          active: true,
          role: Not(In([ROLE_IDS.ADMIN, ROLE_IDS.GUEST])),
        },
      });

      const existingInitiativeRoles = existingRoles.filter(
        (r) => r.initiative_id != null,
      );
      const existingCenterRoles = existingRoles.filter(
        (r) => r.center_id != null,
      );

      const existingInitiativePairs = new Set(
        existingInitiativeRoles.map((r) => `${r.initiative_id}:${r.role}`),
      );
      const incomingInitiativePairs = new Set(
        (dto.role_assignments || []).map((r) => `${r.entity_id}:${r.role_id}`),
      );

      const existingCenterIds = new Set(
        existingCenterRoles.map((r) => r.center_id),
      );
      const incomingCenterIds = new Set(
        (dto.center_assignments || []).map((c) => c.center_id),
      );

      await this._userRepository.update(user.id, {
        last_updated_by: token.id,
        first_name: dto?.first_name,
        last_name: dto?.last_name,
      });

      const initiativeRolesToRemove = existingInitiativeRoles.filter(
        (existing) =>
          !incomingInitiativePairs.has(
            `${existing.initiative_id}:${existing.role}`,
          ),
      );
      const centerRolesToRemove = existingCenterRoles.filter(
        (existing) => !incomingCenterIds.has(existing.center_id),
      );
      const rolesToRemove = [
        ...initiativeRolesToRemove,
        ...centerRolesToRemove,
      ];

      for (const role of rolesToRemove) {
        role.active = false;
        role.last_updated_by = token.id;
        await this._roleByUserRepository.save(role);
      }

      await this.saveUserToDB(dto, token.id);

      const newlyAssignedInitiatives = (dto.role_assignments || []).filter(
        (r) => !existingInitiativePairs.has(`${r.entity_id}:${r.role_id}`),
      );
      const newlyAssignedCenters = (dto.center_assignments || []).filter(
        (c) => !existingCenterIds.has(c.center_id),
      );

      if (
        newlyAssignedInitiatives.length > 0 ||
        newlyAssignedCenters.length > 0 ||
        rolesToRemove.length > 0
      ) {
        await this.sendUserRolesUpdatedEmail({
          user,
          newlyAssigned: newlyAssignedInitiatives,
          newlyAssignedCenters,
          rolesRemoved: rolesToRemove,
        });
      }

      return {
        response: { id: user.id, email: user.email },
        message: 'Roles updated successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this._logger.error(
        `An unexpected error occurred while updating user role: ${error}`,
      );
      throw new InternalServerErrorException(
        `An unexpected error occurred while updating user role: ${error.message}`,
      );
    }
  }

  private async sendUserRolesUpdatedEmail(params: {
    user: User;
    newlyAssigned: { entity_id: number; role_id: number }[];
    newlyAssignedCenters: { center_id: string }[];
    rolesRemoved: RoleByUser[];
  }): Promise<void> {
    const { user, newlyAssigned, newlyAssignedCenters, rolesRemoved } = params;

    const templateDB = await this._templateRepository.findOne({
      where: { name: EmailTemplate.ROLES_UPDATE },
    });

    if (!templateDB) {
      this._logger.warn(
        'Email template email_template_roles_update not found. Skipping notification.',
      );
      return;
    }

    const compiledTemplate = handlebars.compile(templateDB.template);

    const [assignedList, revokedList, assignedCenters, revokedCenters] =
      await Promise.all([
        this.buildInitiativesFromAssignments(newlyAssigned),
        this.buildInitiativesFromRemoved(
          rolesRemoved.filter((r) => r.initiative_id != null),
        ),
        this.buildCentersFromAssignments(newlyAssignedCenters),
        this.buildCentersFromRemoved(
          rolesRemoved.filter((r) => r.center_id != null),
        ),
      ]);

    const emailData: Record<string, any> = {
      userName: `${user.first_name} ${user.last_name}`.trim(),
      new_roles_assigned_per_entity:
        assignedList && assignedList.length > 0 ? assignedList : [],
      revoked_roles: revokedList && revokedList.length > 0 ? revokedList : [],
      new_centers_assigned:
        assignedCenters && assignedCenters.length > 0 ? assignedCenters : [],
      revoked_centers:
        revokedCenters && revokedCenters.length > 0 ? revokedCenters : [],
    };

    const technicalTeamEmailsRecord =
      await this._globalParametersRepository.findOne({
        where: { name: 'technical_team_email' },
        select: { value: true },
      });

    this._emailNotificationManagementService.sendEmail({
      from: {
        email: process.env.EMAIL_SENDER,
        name: 'PRMS Reporting Tool -',
      },
      emailBody: {
        subject: 'PRMS - Your Account Details Have Been Updated',
        to: [user.email],
        cc: [],
        bcc: technicalTeamEmailsRecord.value,
        message: {
          text: 'Account roles updated',
          socketFile: compiledTemplate(emailData),
        },
      },
    });
  }

  private async buildInitiativesFromAssignments(
    assignments: { entity_id: number; role_id: number }[],
  ): Promise<
    { initiative_code: string; initiative_name: string; role_name: string }[]
  > {
    if (!assignments || assignments.length === 0) return [];
    const entityIds = Array.from(new Set(assignments.map((a) => a.entity_id)));
    const roleIds = Array.from(new Set(assignments.map((a) => a.role_id)));

    const [initiatives, roles] = await Promise.all([
      this.clarisaInitiativesRepository.find({ where: { id: In(entityIds) } }),
      this._roleRepository.find({ where: { id: In(roleIds) } }),
    ]);

    const entityMap = new Map(initiatives.map((i) => [i.id, i]));
    const roleMap = new Map(roles.map((r) => [r.id, r]));

    return assignments
      .map((a) => {
        const ent = entityMap.get(a.entity_id);
        const rol = roleMap.get(a.role_id);
        if (!ent || !rol) return null;
        return {
          initiative_code: ent.official_code,
          initiative_name: ent.short_name || ent.name,
          role_name: rol.description,
        };
      })
      .filter(Boolean) as {
      initiative_code: string;
      initiative_name: string;
      role_name: string;
    }[];
  }

  private async buildInitiativesFromRemoved(
    removed: RoleByUser[],
  ): Promise<
    { initiative_code: string; initiative_name: string; role_name: string }[]
  > {
    if (!removed || removed.length === 0) return [];
    const entityIds = Array.from(
      new Set(removed.map((r) => Number(r.initiative_id))),
    );
    const roleIds = Array.from(new Set(removed.map((r) => Number(r.role))));

    const [initiatives, roles] = await Promise.all([
      this.clarisaInitiativesRepository.find({ where: { id: In(entityIds) } }),
      this._roleRepository.find({ where: { id: In(roleIds) } }),
    ]);

    const entityMap = new Map(initiatives.map((i) => [i.id, i]));
    const roleMap = new Map(roles.map((r) => [r.id, r]));

    return removed
      .map((r) => {
        const ent = entityMap.get(Number(r.initiative_id));
        const rol = roleMap.get(Number(r.role));
        if (!ent || !rol) return null;
        return {
          initiative_code: ent.official_code,
          initiative_name: ent.short_name || ent.name,
          role_name: rol.description,
        };
      })
      .filter(Boolean) as {
      initiative_code: string;
      initiative_name: string;
      role_name: string;
    }[];
  }

  private async buildCentersFromAssignments(
    assignments: { center_id: string }[],
  ): Promise<
    { center_code: string; center_name: string; role_name: string }[]
  > {
    if (!assignments || assignments.length === 0) return [];

    const centerCodes = Array.from(
      new Set(assignments.map((a) => a.center_id)),
    );
    const centers = await this.clarisaCentersRepository.find({
      where: { code: In(centerCodes) },
      relations: ['clarisa_institution'],
    });
    const centerMap = new Map(centers.map((c) => [c.code, c]));

    return assignments
      .map((a) => {
        const center = centerMap.get(a.center_id);
        if (!center) return null;
        return {
          center_code: center.code,
          center_name: center.clarisa_institution?.name || center.code,
          role_name: 'Center User',
        };
      })
      .filter(Boolean) as {
      center_code: string;
      center_name: string;
      role_name: string;
    }[];
  }

  private async buildCentersFromRemoved(
    removed: RoleByUser[],
  ): Promise<
    { center_code: string; center_name: string; role_name: string }[]
  > {
    if (!removed || removed.length === 0) return [];

    const centerCodes = Array.from(
      new Set(removed.map((r) => r.center_id).filter(Boolean)),
    );
    const roleIds = Array.from(new Set(removed.map((r) => Number(r.role))));

    const [centers, roles] = await Promise.all([
      this.clarisaCentersRepository.find({
        where: { code: In(centerCodes) },
        relations: ['clarisa_institution'],
      }),
      this._roleRepository.find({ where: { id: In(roleIds) } }),
    ]);

    const centerMap = new Map(centers.map((c) => [c.code, c]));
    const roleMap = new Map(roles.map((r) => [r.id, r]));

    return removed
      .map((r) => {
        const center = centerMap.get(r.center_id);
        const rol = roleMap.get(Number(r.role));
        if (!center || !rol) return null;
        return {
          center_code: center.code,
          center_name: center.clarisa_institution?.name || center.code,
          role_name: rol.description,
        };
      })
      .filter(Boolean) as {
      center_code: string;
      center_name: string;
      role_name: string;
    }[];
  }

  async findRoleByEntity(email: string): Promise<any> {
    try {
      const cleanEmail = email?.trim().toLowerCase();

      const user = await this._userRepository.findOne({
        where: { email: cleanEmail },
      });

      if (!user) {
        return {
          response: [],
          message: 'User not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const roleByEntity = await this._roleByUserRepository
        .createQueryBuilder('rbu')
        .leftJoin('role', 'rol', 'rol.id = rbu.role')
        .leftJoin('clarisa_initiatives', 'ent', 'ent.id = rbu.initiative_id')
        .where('rbu.user = :userId', { userId: user.id })
        .andWhere('rbu.active = true')
        .select([
          'rbu.id AS id',
          'rbu.role AS role_id',
          'rbu.initiative_id AS entity_id',
          'rbu.center_id AS center_id',
        ])
        .getRawMany();

      return {
        response: roleByEntity,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  /**
   * Validates the JWT token and checks if the user exists in the database.
   * @param user The user information extracted from the token.
   * @returns An object containing the validation result.
   */
  async validateToken(user: TokenDto) {
    if (!user || !user.id || !user.email) {
      return {
        status: 401,
        message: 'Invalid or missing token',
        response: null,
      };
    }

    return {
      status: 200,
      message: 'Token is valid',
      response: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        is_valid: true,
      },
    };
  }
}
