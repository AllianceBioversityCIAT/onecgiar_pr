import { ApiProperty } from '@nestjs/swagger';

// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail

/** Owner Center of a listed project. */
export class BilateralProjectListOwnerCenterDto {
  @ApiProperty({ description: 'CLARISA Center code (CENTER-xx).' })
  code: string;

  @ApiProperty({
    description:
      'Acronym of the Center institution; null when the code has no Center row.',
    nullable: true,
    type: String,
  })
  acronym: string | null;
}

/** One live W1/W2 result linked to a listed project. */
export class BilateralProjectListW1w2ResultDto {
  @ApiProperty({ description: 'Result code (the number users see).' })
  resultCode: number;

  @ApiProperty({ nullable: true, type: String })
  title: string | null;

  @ApiProperty({
    description:
      'Official code of the lead Program / Accelerator (lowest code when several); null when the result has none.',
    nullable: true,
    type: String,
  })
  leadProgramCode: string | null;

  @ApiProperty({
    description: 'Result status name; null when the status is unset.',
    nullable: true,
    type: String,
  })
  statusName: string | null;
}

/** One mapped project of the phase. */
export class PortfolioBilateralProjectListItemDto {
  @ApiProperty({ description: 'CLARISA project id.' })
  id: number;

  @ApiProperty({
    description: 'Project code (short name).',
    nullable: true,
    type: String,
  })
  code: string | null;

  @ApiProperty({
    description: 'Project full name.',
    nullable: true,
    type: String,
  })
  name: string | null;

  @ApiProperty({
    description: 'Owner Center; null when it cannot be resolved.',
    nullable: true,
    type: () => BilateralProjectListOwnerCenterDto,
  })
  ownerCenter: BilateralProjectListOwnerCenterDto | null;

  @ApiProperty({
    description:
      'Approved Program / Accelerator mapping codes (normalised, sorted).',
    type: [String],
  })
  programCodes: string[];

  @ApiProperty({
    description:
      'At least one active W3 (bilateral) result of the version, any status except Discontinued.',
  })
  hasBilateral: boolean;

  @ApiProperty({
    description:
      'At least one active W1/W2 result of the version, excluding Discontinued.',
  })
  hasW1w2: boolean;

  @ApiProperty({
    description:
      'The live W1/W2 results behind hasW1w2; empty when hasW1w2 is false.',
    type: () => [BilateralProjectListW1w2ResultDto],
  })
  w1w2Results: BilateralProjectListW1w2ResultDto[];
}

/** Payload (`response`) of `GET portfolio/bilateral-projects/list`. */
export class PortfolioBilateralProjectListResponseDto {
  @ApiProperty({ description: 'Reporting version (phase) of the list.' })
  versionId: number;

  @ApiProperty({ description: 'Phase year of the version.' })
  phaseYear: number;

  @ApiProperty({
    description:
      'Every mapped project of the phase (the same set the KPI totals count), ordered by project code.',
    type: () => [PortfolioBilateralProjectListItemDto],
  })
  projects: PortfolioBilateralProjectListItemDto[];
}
