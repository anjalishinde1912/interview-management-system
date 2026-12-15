import { useRef } from 'react';
import { Button, ErrorText } from '@/shared/ui/form';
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

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="space-y-2">
        {candidate.hasPhoto ? (
          <img
            src={candidatesApi.fileUrl(candidate.id, 'photo', version)}
            alt={`Photo of ${candidate.fullName}`}
            className="size-32 rounded-md border object-cover"
          />
        ) : (
          <div className="flex size-32 items-center justify-center rounded-md border text-xs text-muted-foreground">No photo</div>
        )}
        {canEdit && !candidate.isArchived && (
          <UploadButton
            label={candidate.hasPhoto ? 'Replace photo' : 'Upload photo'}
            accept={ACCEPT.photo}
            disabled={upload.isPending}
            onFile={(file) => upload.mutate({ id: candidate.id, kind: 'photo', file })}
          />
        )}
        {canEdit && <p className="max-w-40 text-xs text-muted-foreground">Face photo only. Never upload a photo of an ID card.</p>}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Resume</p>
        {candidate.hasResume ? (
          <a href={candidatesApi.fileUrl(candidate.id, 'resume', version)} className="text-sm underline">
            Download resume
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">Not uploaded</p>
        )}
        {canEdit && !candidate.isArchived && (
          <UploadButton
            label={candidate.hasResume ? 'Replace resume' : 'Upload resume'}
            accept={ACCEPT.resume}
            disabled={upload.isPending}
            onFile={(file) => upload.mutate({ id: candidate.id, kind: 'resume', file })}
          />
        )}
      </div>

      {upload.isPending && <p className="text-sm text-muted-foreground">Uploading…</p>}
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
      <Button disabled={disabled} onClick={() => input.current?.click()}>
        {label}
      </Button>
    </>
  );
}
