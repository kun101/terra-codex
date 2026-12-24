import { memo, useState, useTransition } from 'react';
import moment from 'moment';
import Stars from './Stars.jsx';

const Review = memo(function Review({ review }) {
  const date = moment(review.date);
  return (
    <article className="review-item" data-testid="review-item">
      <header>
        <h3 className="review-title">{review.title}</h3>
        <Stars rating={review.rating} label={false} />
      </header>
      <p className="review-body">{review.body}</p>
      <footer>
        <strong>{review.author}</strong>
        <span>{review.location}</span>
        <span>{date.format('dddd, MMMM D, YYYY')}</span>
        <span>{date.fromNow()}</span>
        <span>{review.size}</span>
        <span>used for {moment().diff(date, 'days')} days</span>
        <span>{review.helpful} found this helpful</span>
      </footer>
    </article>
  );
});

export default function ProductReviews({ detail }) {
  const [expanding, startExpansion] = useTransition();
  const [showAllReviews, setShowAllReviews] = useState(false);
  const reviewRows = detail.reviews || [];
  const visibleReviews = showAllReviews ? reviewRows : reviewRows.slice(0, 5);

  const handleShowAll = () => {
    startExpansion(() => setShowAllReviews(true));
  };

  return (
    <section className="reviews-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Studio notes from owners</p>
          <h2>
            Reviews <span className="review-total">({reviewRows.length})</span>
          </h2>
        </div>
        <div className="review-summary">
          <Stars rating={detail.rating} />
          <span>{detail.rating.toFixed(1)} average</span>
        </div>
      </div>

      <div className="review-list">
        {visibleReviews.map((review) => (
          <Review key={review.id} review={review} />
        ))}
      </div>

      {!showAllReviews ? (
        <button
          type="button"
          className="btn btn-outline"
          data-testid="show-all-reviews"
          aria-busy={expanding}
          disabled={expanding}
          onClick={handleShowAll}
        >
          Show all {reviewRows.length} reviews
        </button>
      ) : (
        <p className="reviews-expanded">Showing all {reviewRows.length} reviews for this piece.</p>
      )}
    </section>
  );
}
