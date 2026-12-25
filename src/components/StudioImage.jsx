import { webp } from '../lib/images.js';

// Gallery and carousel images share the full-size WebP fallback.
// Leave the original img element and PNG URL available as the fallback.
export default function StudioImage({ src, variant = '', ...props }) {
  const alternative = webp(src, variant === 'card' ? '-card' : '');
  const avif = alternative?.replace(/\.webp$/, variant === 'gallery' ? '-gallery.avif' : '.avif');
  return (
    <picture className="studio-picture">
      {alternative && <source type="image/avif" srcSet={avif} />}
      {alternative && <source type="image/webp" srcSet={alternative} />}
      <img {...props} src={src} />
    </picture>
  );
}
