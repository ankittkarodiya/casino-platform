import { IsIn, IsInt, Max, Min } from 'class-validator';

export class DiceDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  @IsIn(['under', 'over'])
  direction!: 'under' | 'over';

  @IsInt()
  @Min(2)
  @Max(98)
  target!: number;
}