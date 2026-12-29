import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import bz2 from 'unbzip2-stream';
import tar from 'tar-stream';

/** Strømmer ut .tar.bz2 til mappe uten å kalle systemets bzip2/tar. */
export async function extractTarBz2ToDirectory(
  archivePath: string,
  destDir: string,
): Promise<{ fileCount: number }> {
  let fileCount = 0;
  const extract = tar.extract();

  await new Promise<void>((resolve, reject) => {
    extract.on('entry', (header, stream, next) => {
      if (header.type !== 'file') {
        stream.resume();
        stream.on('end', () => next());
        stream.on('error', reject);
        return;
      }
      fileCount += 1;
      const outPath = join(destDir, header.name.replace(/^(\.\/|\/)*/, ''));
      const dir = dirname(outPath);
      mkdir(dir, { recursive: true })
        .then(() =>
          pipeline(stream, createWriteStream(outPath))
            .then(() => next())
            .catch(reject),
        )
        .catch(reject);
    });
    extract.on('finish', () => resolve());
    extract.on('error', reject);

    pipeline(createReadStream(archivePath), bz2(), extract).catch(reject);
  });

  return { fileCount };
}