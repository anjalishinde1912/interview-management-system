import { useRef } from 'react';
import { Button, buttonClasses, ErrorText } from '@/shared/ui/form';
import { DownloadIcon, FileIcon, ImageIcon, UploadIcon } from '@/shared/ui/icons';
import { Spinner } from '@/shared/ui/surface';
import { candidatesApi, type CandidateDetail, type FileKind } from '../api/candidates-api';
import { useUploadCandidateFile } from '../hooks/use-candidates';

const ACCEPT: Record<FileKind, string> = {
  photo: 'image/jpeg,image/png,image/webp',
  resume: '.pdf,.doc,.docx,application/pdf',
};

/** Face photo and resume. Upload is separate from saving the candidate, so a failure can simply be retried. */
export function CandidateFiles({ candidate, canEdit }: { candidate: CandidateDetail; canEdit: boolean }) {
  const upload = useUploadCandidateFile();
  const version = candidate.updatedAt;
  const editable = canEdit && !candidate.isArchived;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        {candidate.hasPhoto ? (
          <img
            src={candidatesApi.fileUrl(candidate.id, 'photo', version)}
            alt={`Photo of ${candidate.fullName}`}
            className="size-28 shrink-0 rounded-xl border object-cover shadow-xs"
          />
        ) : (
          <div className="flex size-28 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed bg-muted text-xs text-muted-foreground">
            <ImageIcon className="size-6" />
            No photo
          </div>
        )}
        <div className="space-y-2">
          <p className="text-sm font-semibold">Face photo</p>
          {editable && (
            <UploadButton
              label={candidate.hasPhoto ? 'Replace photo' : 'Upload photo'}
              accept={ACCEPT.photo}
              disabled={upload.isPending}
              onFile={(file) => upload.mutate({ id: candidate.id, kind: 'photo', file })}
            />
          )}
          {canEdit && <p className="text-xs text-muted-foreground">Face photo only. Never upload a photo of an ID card.</p>}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
          <FileIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Resume</p>
          <p className="text-xs text-muted-foreground">{candidate.hasResume ? 'PDF or Word document' : 'Not uploaded'}</p>
        </div>
        {candidate.hasResume && (
          <a
            href={candidatesApi.fileUrl(candidate.id, 'resume', version)}
            className={buttonClasses('ghost', 'sm')}
            aria-label="Download resume"
          >
            <DownloadIcon />
            Download
          </a>
        )}
      </div>
      {editable && (
        <UploadButton
          label={candidate.hasResume ? 'Replace resume' : 'Upload resume'}
          accept={ACCEPT.resume}
          disabled={upload.isPending}
          onFile={(file) => upload.mutate({ id: candidate.id, kind: 'resume', file })}
        />
      )}

      {upload.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          Uploading…
        </p>
      )}
      {upload.isError && (
        <div className="space-y-1">
          <ErrorText error={upload.error} />
          <p className="text-xs text-muted-foreground">The candidate is saved. Choose the file again to retry.</p>
        </div>
      )}
    </div>
  );
}

function UploadButton({ label, accept, disabled, onFile }: { label: string; accept: string; disabled: boolean; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
      <Button size="sm" disabled={disabled} onClick={() => input.current?.click()}>
        <UploadIcon />
        {label}
      </Button>
    </>
  );
}
