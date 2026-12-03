import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Body of `POST results/bilateral-center-results/mds-export` (spec `bilateral/center-mds-export`,
 * CME-T-2, design 6). `includeProjectTagging` is deliberately absent: with
 * `forbidNonWhitelisted` a body that sends it is a 400.
 */
export class MdsExportDto {
  @ApiProperty({
    description: 'Center code or acronym, as the center list resolves it.',
  })
  @IsString()
  @IsNotEmpty()
  centerId: string;

  @ApiProperty({
    type: [Number],
    description: 'Reporting phases (versions) of the list, 1 to 10.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  versionIds: number[];

  @ApiPropertyOptional({
    enum: ['bilateral'],
    description: 'Same meaning as the list `scope` query parameter.',
  })
  @IsOptional()
  @IsIn(['bilateral'])
  scope?: 'bilateral';

  @ApiProperty({
    type: [Number],
    description: 'Result ids visible in the list, 1 to 5000.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  resultIds: number[];
}
