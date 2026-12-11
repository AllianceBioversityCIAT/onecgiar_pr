import { ApiProperty } from '@nestjs/swagger';

// @akili-spec changes/portfolio-overview-revamp/global-filters (GLF-T-1)

/** One project of the dimensions map (id and labels only). */
export class PortfolioResultDimensionsProjectDto {
  @ApiProperty({ description: 'CLARISA project id.' })
  id: number;

  @ApiProperty({ description: 'Short name of the project.' })
  shortName: string;

  @ApiProperty({ description: 'Full name of the project.' })
  fullName: string;

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'CLARISA code of the project owner Center (organization code, else the W3 acronym alias); null when it cannot be resolved.',
  })
  ownerCenterCode: string | null;
}

/** One Center of the dimensions map (code and labels only). */
export class PortfolioResultDimensionsCenterDto {
  @ApiProperty({ description: 'CLARISA Center code (e.g. CENTER-03).' })
  code: string;

  @ApiProperty({
    description:
      'Acronym of the Center institution. A code with no catalogue row is labelled by the code itself.',
  })
  acronym: string;

  @ApiProperty({
    description:
      'Name of the Center institution. A code with no catalogue row is labelled by the code itself.',
  })
  name: string;
}

/** Newest rejection record of one result at status Rejected (changes/portfolio-rejection-reason-export, PRE-T-1). */
export class PortfolioRejectionDto {
  @ApiProperty({ description: 'Result id (joins the page rows id).' })
  resultId: number;

  @ApiProperty({
    description: 'Trimmed rejection comment, or null when empty.',
    nullable: true,
    type: String,
  })
  comment: string | null;

  @ApiProperty({
    description:
      'Official code of the deciding Science Program; null when the record has no initiative.',
    nullable: true,
    type: String,
  })
  programCode: string | null;

  @ApiProperty({
    description: 'Name of the deciding Science Program.',
    nullable: true,
    type: String,
  })
  programName: string | null;

  @ApiProperty({
    description: 'Date of the rejection record, YYYY-MM-DD.',
    example: '2026-11-10',
  })
  rejectedAt: string;
}

export class PortfolioResultDimensionsResponseDto {
  @ApiProperty({ description: 'Resolved reporting version id.' })
  versionId: number;

  @ApiProperty({
    description: 'Name of the resolved reporting phase.',
    nullable: true,
    type: String,
  })
  phaseName: string | null;

  @ApiProperty({
    description:
      'Positional pairs [resultId, projectId], one per active result / active project link, each pair once.',
    type: 'array',
    items: { type: 'array', items: { type: 'number' } },
    example: [[101, 5]],
  })
  projectLinks: Array<[number, number]>;

  @ApiProperty({
    description:
      'Positional pairs [resultId, centerCode], one per active result / active Center link (lead or contributing), each pair once.',
    type: 'array',
    items: {
      type: 'array',
      items: { oneOf: [{ type: 'number' }, { type: 'string' }] },
    },
    example: [[101, 'CENTER-03']],
  })
  centerLinks: Array<[number, string]>;

  @ApiProperty({
    description: 'Labels of every project in projectLinks.',
    type: [PortfolioResultDimensionsProjectDto],
  })
  projects: PortfolioResultDimensionsProjectDto[];

  @ApiProperty({
    description:
      'Labels of every Center in centerLinks, plus every project owner Center.',
    type: [PortfolioResultDimensionsCenterDto],
  })
  centers: PortfolioResultDimensionsCenterDto[];

  @ApiProperty({
    description:
      'Ids of the projects linked to at least one W3 (bilateral, source API) result of the version.',
    type: [Number],
  })
  w3ProjectIds: number[];

  @ApiProperty({
    description:
      'One entry per active, in-scope result of the version at status Rejected that has a rejection record (newest record).',
    type: [PortfolioRejectionDto],
  })
  rejections: PortfolioRejectionDto[];
}
