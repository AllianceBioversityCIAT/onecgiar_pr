import { BadRequestException } from '@nestjs/common';
import { BilateralAiFileStorageService } from './bilateral-ai-file-storage.service';

describe('BilateralAiFileStorageService', () => {
  let service: BilateralAiFileStorageService;

  beforeEach(() => {
    process.env.BILATERAL_AI_BUCKET_NAME = 'test-bucket';
    process.env.BILATERAL_AI_PREFIX = 'prms/test';
    service = new BilateralAiFileStorageService();
  });

  afterEach(() => {
    delete process.env.BILATERAL_AI_BUCKET_NAME;
    delete process.env.BILATERAL_AI_PREFIX;
  });

  describe('validateSources', () => {
    it('should throw when no sources provided', () => {
      expect(() => service.validateSources([], [])).toThrow(
        BadRequestException,
      );
    });

    it('should throw when no sources and empty text', () => {
      expect(() => service.validateSources([], [], '   ')).toThrow(
        BadRequestException,
      );
    });

    it('should accept text as a valid source', () => {
      expect(() => service.validateSources([], [], 'hello')).not.toThrow();
    });

    it('should throw when more than 6 sources provided', () => {
      const files = Array.from({ length: 4 }, () => ({
        buffer: Buffer.from('x'),
        size: 100,
        originalname: 'doc.pdf',
      }));
      const audio = Array.from({ length: 3 }, () => ({
        buffer: Buffer.from('x'),
        size: 100,
        originalname: 'audio.mp3',
      }));

      expect(() => service.validateSources(files, audio)).toThrow(
        BadRequestException,
      );
    });

    it('should throw when bucket is not configured', () => {
      delete process.env.BILATERAL_AI_BUCKET_NAME;
      service = new BilateralAiFileStorageService();

      expect(() =>
        service.validateSources(
          [
            {
              buffer: Buffer.from('x'),
              size: 100,
              originalname: 'doc.pdf',
            },
          ],
          [],
        ),
      ).toThrow(BadRequestException);
    });

    it('should throw when file exceeds 25 MB', () => {
      const bigFile = {
        buffer: Buffer.alloc(1),
        size: 25_000_001,
        originalname: 'huge.pdf',
      };

      expect(() => service.validateSources([bigFile], [])).toThrow(
        BadRequestException,
      );
    });

    it('should throw when file has no buffer', () => {
      const noBufferFile = {
        size: 100,
        originalname: 'doc.pdf',
      };

      expect(() => service.validateSources([noBufferFile], [])).toThrow(
        BadRequestException,
      );
    });

    it('should throw for unsupported document extension', () => {
      const file = {
        buffer: Buffer.from('x'),
        size: 100,
        originalname: 'image.png',
      };

      expect(() => service.validateSources([file], [])).toThrow(
        BadRequestException,
      );
    });

    it('should accept supported document extensions', () => {
      const extensions = ['pdf', 'docx', 'txt', 'xls', 'xlsx', 'pptx'];

      for (const ext of extensions) {
        const file = {
          buffer: Buffer.from('x'),
          size: 100,
          originalname: `file.${ext}`,
        };
        expect(() => service.validateSources([file], [])).not.toThrow();
      }
    });

    it('should throw for unsupported audio extension', () => {
      const file = {
        buffer: Buffer.from('x'),
        size: 100,
        originalname: 'sound.aac',
      };

      expect(() => service.validateSources([], [file])).toThrow(
        BadRequestException,
      );
    });

    it('should accept supported audio extensions', () => {
      const extensions = ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'webm'];

      for (const ext of extensions) {
        const file = {
          buffer: Buffer.from('x'),
          size: 100,
          originalname: `file.${ext}`,
        };
        expect(() => service.validateSources([], [file])).not.toThrow();
      }
    });

    it('should throw when text exceeds 50,000 characters', () => {
      const longText = 'x'.repeat(50_001);

      expect(() => service.validateSources([], [], longText)).toThrow(
        BadRequestException,
      );
    });

    it('should accept text at exactly 50,000 characters', () => {
      const maxText = 'x'.repeat(50_000);

      expect(() => service.validateSources([], [], maxText)).not.toThrow();
    });
  });

  describe('getBucketName', () => {
    it('should return the configured bucket name', () => {
      expect(service.getBucketName()).toBe('test-bucket');
    });

    it('should throw when bucket is not configured', () => {
      delete process.env.BILATERAL_AI_BUCKET_NAME;
      service = new BilateralAiFileStorageService();

      expect(() => service.getBucketName()).toThrow(BadRequestException);
    });
  });

  describe('uploadFiles', () => {
    it('should throw when bucket is not configured', async () => {
      delete process.env.BILATERAL_AI_BUCKET_NAME;
      service = new BilateralAiFileStorageService();

      await expect(service.uploadFiles('job-1', [])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should upload files and return stored file metadata', async () => {
      const putObjectMock = {
        promise: jest.fn().mockResolvedValue({}),
      };
      (service as any).s3 = {
        putObject: jest.fn().mockReturnValue(putObjectMock),
      };

      const files = [
        {
          buffer: Buffer.from('content'),
          size: 7,
          originalname: 'test-file.pdf',
          mimetype: 'application/pdf',
        },
      ];

      const result = await service.uploadFiles('job-1', files);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(
        expect.objectContaining({
          name: 'test-file.pdf',
          mimeType: 'application/pdf',
          size: 7,
        }),
      );
      expect(result[0].key).toContain('prms/test/job-1/');
    });

    it('should sanitize special characters in filenames', async () => {
      const putObjectMock = {
        promise: jest.fn().mockResolvedValue({}),
      };
      (service as any).s3 = {
        putObject: jest.fn().mockReturnValue(putObjectMock),
      };

      const files = [
        {
          buffer: Buffer.from('x'),
          size: 1,
          originalname: 'my file (1).pdf',
          mimetype: 'application/pdf',
        },
      ];

      const result = await service.uploadFiles('job-1', files);

      expect(result[0].name).toBe('my_file__1_.pdf');
    });

    it('should upload multiple files concurrently', async () => {
      const putObjectMock = {
        promise: jest.fn().mockResolvedValue({}),
      };
      (service as any).s3 = {
        putObject: jest.fn().mockReturnValue(putObjectMock),
      };

      const files = [
        {
          buffer: Buffer.from('a'),
          size: 1,
          originalname: 'a.pdf',
          mimetype: 'application/pdf',
        },
        {
          buffer: Buffer.from('b'),
          size: 1,
          originalname: 'b.docx',
          mimetype: 'application/docx',
        },
      ];

      const result = await service.uploadFiles('job-1', files);

      expect(result).toHaveLength(2);
      expect((service as any).s3.putObject).toHaveBeenCalledTimes(2);
    });
  });

  describe('getObjectStream', () => {
    it('should throw when bucket is not configured', async () => {
      delete process.env.BILATERAL_AI_BUCKET_NAME;
      service = new BilateralAiFileStorageService();

      await expect(service.getObjectStream('some/key')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should return the object stream and its size from HeadObject, without buffering', async () => {
      const fakeStream = { pipe: jest.fn(), on: jest.fn() };
      const headObjectMock = {
        promise: jest.fn().mockResolvedValue({ ContentLength: 12345 }),
      };
      const getObjectMock = {
        createReadStream: jest.fn().mockReturnValue(fakeStream),
      };
      (service as any).s3 = {
        headObject: jest.fn().mockReturnValue(headObjectMock),
        getObject: jest.fn().mockReturnValue(getObjectMock),
      };

      const result = await service.getObjectStream('prms/test/job-1/file.pdf');

      expect((service as any).s3.headObject).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'prms/test/job-1/file.pdf',
      });
      expect((service as any).s3.getObject).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'prms/test/job-1/file.pdf',
      });
      // getObject().promise() is never called — proves the object is streamed, not buffered.
      expect(getObjectMock).not.toHaveProperty('promise');
      expect(result).toEqual({ stream: fakeStream, size: 12345 });
    });

    it('should default size to 0 when HeadObject returns no ContentLength', async () => {
      const headObjectMock = {
        promise: jest.fn().mockResolvedValue({}),
      };
      const getObjectMock = {
        createReadStream: jest.fn().mockReturnValue({}),
      };
      (service as any).s3 = {
        headObject: jest.fn().mockReturnValue(headObjectMock),
        getObject: jest.fn().mockReturnValue(getObjectMock),
      };

      const result = await service.getObjectStream('prms/test/job-1/empty.pdf');

      expect(result.size).toBe(0);
    });
  });

  // `AWL-T-4` (spec `bilateral/ai-web-link-sources`): links count toward the cap, snapshots upload.
  describe('web links (AWL-T-4)', () => {
    const file = (name: string) => ({
      buffer: Buffer.from('x'),
      size: 1,
      originalname: name,
    });

    it('(2) counts links toward the cap of 6: 4 files + text + 2 links is refused', () => {
      const docs = [file('a.pdf'), file('b.pdf'), file('c.pdf'), file('d.pdf')];
      expect(() => service.validateSources(docs, [], 'text', 2)).toThrow(
        'A maximum of 6 sources is allowed.',
      );
      expect(() => service.validateSources(docs, [], 'text', 1)).not.toThrow();
    });

    it('a links-only job is a valid source set', () => {
      expect(() => service.validateSources([], [], undefined, 1)).not.toThrow();
    });

    it('without linkCount the behaviour is unchanged (zero sources still refused)', () => {
      expect(() => service.validateSources([], [])).toThrow(
        'At least one document, audio file, or text source is required.',
      );
    });

    describe('uploadSnapshots', () => {
      const stubS3 = () => {
        const putObject = jest
          .fn()
          .mockReturnValue({ promise: jest.fn().mockResolvedValue({}) });
        (service as any).s3 = { putObject };
        return putObject;
      };

      it('stores text as text/plain utf-8 and pdf as application/pdf under {prefix}/{jobId}/{uuid}-weblink-{n}.ext with no host in the key', async () => {
        const putObject = stubS3();
        const pdf = Buffer.from('%PDF-1.4');

        const result = await service.uploadSnapshots('job-1', [
          {
            url: 'https://example.org/a?x=1',
            kind: 'text',
            text: 'héllo',
            bytes: 5,
          },
          {
            url: 'https://example.org/b.pdf',
            kind: 'pdf',
            data: pdf,
            bytes: 8,
          },
        ]);

        expect(result).toHaveLength(2);
        expect(result[0]).toEqual({
          url: 'https://example.org/a?x=1',
          kind: 'text',
          key: expect.stringMatching(
            /^prms\/test\/job-1\/[0-9a-f-]{36}-weblink-1\.txt$/,
          ),
        });
        expect(result[1].key).toMatch(
          /^prms\/test\/job-1\/[0-9a-f-]{36}-weblink-2\.pdf$/,
        );
        expect(result.map((r) => r.key).join()).not.toContain('example');
        const first = putObject.mock.calls[0][0];
        expect(first.ContentType).toBe('text/plain; charset=utf-8');
        expect(Buffer.isBuffer(first.Body)).toBe(true);
        expect(first.Body.toString('utf8')).toBe('héllo');
        const second = putObject.mock.calls[1][0];
        expect(second.ContentType).toBe('application/pdf');
        expect(second.Body).toBe(pdf);
        expect(second.Bucket).toBe('test-bucket');
      });

      it('returns an empty list without touching S3 when there are no snapshots', async () => {
        const putObject = stubS3();
        await expect(service.uploadSnapshots('job-1', [])).resolves.toEqual([]);
        expect(putObject).not.toHaveBeenCalled();
      });

      it('throws when storage is not configured', async () => {
        delete process.env.BILATERAL_AI_BUCKET_NAME;
        const unconfigured = new BilateralAiFileStorageService();
        await expect(
          unconfigured.uploadSnapshots('job-1', [
            { url: 'https://a.org', kind: 'text', text: 'x', bytes: 1 },
          ]),
        ).rejects.toThrow(BadRequestException);
      });
    });
  });
});
