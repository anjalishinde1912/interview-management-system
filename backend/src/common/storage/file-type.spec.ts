import { detectFileType } from './file-type';

const bytes = (...values: number[]) => Buffer.from(values);

describe('detectFileType', () => {
  it('detects a PDF', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7\n...'))).toBe('pdf');
  });

  it('detects JPEG, PNG and WebP images', () => {
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toBe('jpeg');
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe('png');
    expect(detectFileType(Buffer.concat([Buffer.from('RIFF'), bytes(0, 0, 0, 0), Buffer.from('WEBPVP8 ')]))).toBe('webp');
  });

  it('detects Word documents', () => {
    expect(detectFileType(Buffer.concat([bytes(0x50, 0x4b, 0x03, 0x04), Buffer.from('....word/document.xml')]))).toBe('docx');
    expect(detectFileType(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))).toBe('doc');
  });

  it('rejects a ZIP that is not a Word document', () => {
    expect(detectFileType(Buffer.concat([bytes(0x50, 0x4b, 0x03, 0x04), Buffer.from('payload.exe')]))).toBeNull();
  });

  it('rejects text renamed to look like an image', () => {
    expect(detectFileType(Buffer.from('<script>alert(1)</script>'))).toBeNull();
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
  });
});
