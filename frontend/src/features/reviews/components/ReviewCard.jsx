import { formatRelativeDate } from "../utils/reviewFormat";

export default function ReviewCard({ review, index = 0 }) {
  // Obtener la inicial del nombre del cliente
  const initial = review.clientName ? review.clientName.charAt(0).toUpperCase() : "C";

  return (
    <article className="review-card" style={{ "--review-delay": `${index * 70}ms` }}>
      <div className="review-card-top">
        <i className="fa-solid fa-quote-left quote-icon" aria-hidden="true" />
      </div>

      <p className="review-text">"{review.comment}"</p>

      <div className="review-stars-row">
        {[...Array(5)].map((_, i) => (
          <i
            key={i}
            className={`fa-star review-star ${
              i < review.rating ? "fa-solid is-filled" : "fa-regular is-empty"
            }`}
            aria-hidden="true"
          />
        ))}
      </div>

      <div className="review-card-footer">
        {/* Avatar basado en iniciales en lugar de foto */}
        <div className="avatar-initial">{initial}</div>
        <div className="user-details">
          <h4 className="user-name">{review.clientName}</h4>
          <span className="review-date" title={review.date}>
            {formatRelativeDate(review.date)}
          </span>
        </div>
      </div>
    </article>
  );
}
