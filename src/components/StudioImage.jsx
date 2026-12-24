import { webp } from '../lib/images.js';

// Large editorial images and featured carousel pieces have AVIF versions.
// Leave the original img element and PNG URL available as the fallback.
export default function StudioImage({ src, ...props }) {
  const alternative = webp(src);
  return (
    <picture className="studio-picture">
      {alternative && <source type="image/avif" srcSet={alternative.replace(/\.webp$/, '.avif')} />}
      {alternative && <source type="image/webp" srcSet={alternative} />}
      <img {...props} src={src} />
    </picture>
  );
}
