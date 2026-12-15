import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthUser } from '../../common/types/auth-user';
import {
  type CandidateDetail,
  type CandidateListItem,
  CandidatesService,
  type DuplicateMatch,
  type Page,
} from './candidates.service';
import {
  CreateCandidateDto,
  DuplicatesQueryDto,
  FILE_KINDS,
  type FileKind,
  ListCandidatesQueryDto,
  UpdateCandidateDto,
  UploadFileDto,
} from './dto/candidate.dto';
import { ParseFileKindPipe } from './file-kind.pipe';

/** Endpoints and roles: docs/features/02-candidates.md (section "API"). */
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  /** INTERVIEWER: only candidates on a round they are on (scoped in the service). */
  @Roles(Role.HR, Role.ADMIN, Role.INTERVIEWER)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListCandidatesQueryDto): Promise<Page<CandidateListItem>> {
    return this.candidatesService.list(user, query);
  }

  /** Warn-only duplicate check for the form (same phone or email). */
  @Roles(Role.HR, Role.ADMIN)
  @Get('duplicates')
  duplicates(@Query() query: DuplicatesQueryDto): Promise<DuplicateMatch[]> {
    return this.candidatesService.findDuplicates(query);
  }

  /** Accepted government ID types (a setting). Security needs it at entry (05). */
  @Roles(Role.HR, Role.ADMIN, Role.SECURITY)
  @Get('id-proof-types')
  idProofTypes(): Promise<string[]> {
    return this.candidatesService.idProofTypes();
  }

  @Roles(Role.HR, Role.ADMIN, Role.INTERVIEWER)
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<CandidateDetail> {
    return this.candidatesService.get(user, id);
  }

  @Roles(Role.HR, Role.ADMIN)
  @Post()
  create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateCandidateDto,
  ): Promise<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }> {
    return this.candidatesService.create(actor, dto);
  }

  @Roles(Role.HR, Role.ADMIN)
  @Patch(':id')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateDto,
  ): Promise<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }> {
    return this.candidatesService.update(actor, id, dto);
  }

  @Roles(Role.HR, Role.ADMIN)
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archive(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<CandidateDetail> {
    return this.candidatesService.archive(actor, id);
  }

  /**
   * Upload a resume or face photo: multipart/form-data with `kind` and `file`.
   * The bytes go through the API (checked for real type and size) into private storage;
   * they are never publicly reachable. ID card images are not accepted anywhere.
   */
  @Roles(Role.HR, Role.ADMIN)
  @Post(':id/files')
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UploadFileDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<CandidateDetail> {
    return this.candidatesService.uploadFile(actor, id, dto.kind, file);
  }

  /** Streams the file after the same access check as the profile (cloud storage: short-lived redirect). */
  @Roles(Role.HR, Role.ADMIN, Role.INTERVIEWER)
  @Get(':id/files/:kind')
  async downloadFile(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind', new ParseFileKindPipe(FILE_KINDS)) kind: FileKind,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile | undefined> {
    const file = await this.candidatesService.downloadFile(user, id, kind);
    res.setHeader('Cache-Control', 'private, no-store');
    if (file.kind === 'redirect') {
      res.redirect(HttpStatus.FOUND, file.url);
      return undefined;
    }
    const ext = file.contentType.split('/').pop() ?? 'bin';
    return new StreamableFile(file.stream, {
      type: file.contentType,
      length: file.size,
      // Photos display inline; resumes download so the browser never renders them in our origin.
      disposition: `${kind === 'photo' ? 'inline' : 'attachment'}; filename="${kind}.${ext}"`,
    });
  }
}
