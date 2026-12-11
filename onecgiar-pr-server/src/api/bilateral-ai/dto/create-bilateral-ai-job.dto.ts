import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateBilateralAiJobDto {
  @IsInt()
  project_id: number;

  @IsInt()
  center_id: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  program_code: string;

  @IsOptional()
  @IsString()
  @MaxLength(50000)
  text?: string;

  /**
   * `AWL-R-1` (spec `bilateral/ai-web-link-sources`): 0..6 public web page addresses, one source
   * each. Swagger documentation ONLY. No `ValidationPipe` runs on `POST center/ai/jobs` (P-2),
   * so these decorators never execute; `BilateralAiService.parseWebLinks` is the real parser and
   * refuses any non-string entry as `invalid_address`. The multipart field arrives as `string`,
   * `string[]` or absent.
   */
  @ApiPropertyOptional({
    type: [String],
    maxItems: 6,
    description:
      'Public web page addresses (http/https), repeated form field. Each counts as one source toward the cap of 6.',
  })
  web_links?: string | string[];
}
