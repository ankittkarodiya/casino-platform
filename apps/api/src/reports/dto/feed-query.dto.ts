import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  offset?: number;
}

export class FeedQueryDto extends PageQueryDto {
  // credits = mint and give/reclaim, games = bets, wins and refunds
  @IsOptional()
  @IsIn(['credits', 'games', 'all'])
  kind?: 'credits' | 'games' | 'all';

  // A single type overrides kind
  @IsOptional()
  @IsIn(['mint', 'transfer', 'bet', 'win', 'refund'])
  type?: 'mint' | 'transfer' | 'bet' | 'win' | 'refund';
}