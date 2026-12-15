import { BadRequestException, type PipeTransform } from '@nestjs/common';

/** Validates a route parameter against a fixed list, e.g. `resume` | `photo`. */
export class ParseFileKindPipe<T extends string> implements PipeTransform<string, T> {
  constructor(private readonly allowed: readonly T[]) {}

  transform(value: string): T {
    if (!(this.allowed as readonly string[]).includes(value)) {
      throw new BadRequestException(`kind must be one of: ${this.allowed.join(', ')}`);
    }
    return value as T;
  }
}
