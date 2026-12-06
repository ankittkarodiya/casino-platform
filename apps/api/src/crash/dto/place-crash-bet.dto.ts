import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class PlaceCrashBetDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  // Optional: cash out automatically at this multiplier, e.g. 2.5
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1.01)
  @Max(10000)
  autoCashout?: number;
}