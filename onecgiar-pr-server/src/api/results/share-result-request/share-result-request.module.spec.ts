// @akili-spec notifications/notifications-excel-export NEX-T-3 (falsifier f)
import 'reflect-metadata';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import { ClarisaCenter } from '../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaInstitution } from '../../../clarisa/clarisa-institutions/entities/clarisa-institution.entity';
import { ShareResultRequestModule } from './share-result-request.module';
import { NotificationsExportService } from './services/notifications-export.service';

const PARAMTYPES = 'design:paramtypes';
const SELF_DECLARED = 'self:paramtypes';

/** Tokens provided by the module's own `TypeOrmModule.forFeature(...)` import. */
function forFeatureTokens(): Set<unknown> {
  const imports: any[] = Reflect.getMetadata(
    'imports',
    ShareResultRequestModule,
  );
  const tokens = new Set<unknown>();
  for (const imported of imports) {
    if (
      imported?.module === TypeOrmModule &&
      Array.isArray(imported.providers)
    ) {
      for (const provider of imported.providers) tokens.add(provider.provide);
    }
  }
  return tokens;
}

describe('ShareResultRequestModule wiring (NEX-T-3)', () => {
  it('registers NotificationsExportService and the controller dependency', () => {
    const providers: unknown[] = Reflect.getMetadata(
      'providers',
      ShareResultRequestModule,
    );
    expect(providers).toContain(NotificationsExportService);
  });

  it('forFeature provides the repository token of every @InjectRepository the export service asks for', () => {
    const selfParams: Array<{ index: number; param: unknown }> =
      Reflect.getMetadata(SELF_DECLARED, NotificationsExportService) ?? [];
    expect(selfParams.length).toBeGreaterThanOrEqual(2);
    const available = forFeatureTokens();
    for (const { param } of selfParams) {
      expect(available.has(param)).toBe(true);
    }
  });

  it('forFeature lists ClarisaCenter and ClarisaInstitution', () => {
    const available = forFeatureTokens();
    expect(available.has(getRepositoryToken(ClarisaCenter))).toBe(true);
    expect(available.has(getRepositoryToken(ClarisaInstitution))).toBe(true);
  });

  it('no constructor parameter of the export service is left undefined (Nest would fail at boot)', () => {
    const paramtypes: unknown[] = [
      ...(Reflect.getMetadata(PARAMTYPES, NotificationsExportService) ?? []),
    ];
    for (const { index, param } of Reflect.getMetadata(
      SELF_DECLARED,
      NotificationsExportService,
    ) ?? []) {
      paramtypes[index] = param;
    }
    expect(paramtypes).toHaveLength(5);
    expect(paramtypes.every((p) => p !== undefined)).toBe(true);
  });
});
