import { webp } from '../lib/images.js';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../lib/api.js';
import Stars from './Stars.jsx';

function ProductCard({ product, loading = 'lazy' }) {
  return (
    <Link
      to={`/product/${product.slug}`}
      className="product-card reveal"
      data-testid="product-card"
      data-slug={product.slug}
    >
      <div className="product-card-media">
        <img
          data-testid="product-image"
          width="640"
          height="640"
          srcSet={webp(product.image, '-card')}
          src={product.image}
          alt={product.name}
          loading={loading}
          decoding="async"
        />
      </div>
      <div className="product-card-body">
        <p className="product-card-badge">{product.badge}</p>
        <h3>{product.name}</h3>
        <div className="product-card-meta">
          <span>{product.categoryLabel}</span>
          <Stars rating={product.rating} />
        </div>
        <p className="product-card-price">
          {formatPrice(product.price)}
          {product.compareAtPrice ? <s>{formatPrice(product.compareAtPrice)}</s> : null}
        </p>
      </div>
    </Link>
  );
}

export default memo(ProductCard);
