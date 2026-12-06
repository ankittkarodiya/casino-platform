import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class ReportQueryDto {
  // How many days back, counting today (UTC days). Default 30.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;

  // Superadmin only: look at one admin's players. Admins always see their own.
  @IsOptional()
  @IsUUID()
  adminId?: string;
}
