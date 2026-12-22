'use client';

import Image, { type ImageProps } from 'next/image';
import { imgproxyImageLoader } from '@/lib/imgproxy/loader';

type ProxiedImageProps = Omit<ImageProps, 'loader'>;

/**
 * Remote images via same-origin /api/img (imgproxy when configured, passthrough otherwise).
 */
export function ProxiedImage({ src, alt, ...rest }: ProxiedImageProps) {
  if (typeof src === 'string' && src.startsWith('/')) {
    return <Image src={src} alt={alt} {...rest} />;
  }

  return <Image src={src} alt={alt} loader={imgproxyImageLoader} {...rest} />;
}