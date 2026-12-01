import "./PackagingShowcase.css";

const PACKAGING_ITEMS = [
  {
    id: "caja",
    label: "Caja",
    image: "/img/Logo/caja.webp",
  },
  {
    id: "mono",
    label: "Moño",
    image: "/img/Logo/moño.webp",
  },
  {
    id: "masmelos",
    label: "Masmelos",
    image: "/img/Logo/masmelos.webp",
  },
  {
    id: "decoraciones",
    label: "Decoraciones",
    image: "/img/Logo/decoracion.webp",
  },
  {
    id: "tarjeta",
    label: "Tarjeta",
    image: "/img/Logo/targeta.webp",
  },
];

export default function PackagingShowcase() {
  return (
    <section className="packaging-showcase" data-reveal aria-labelledby="packaging-title">
      <div className="home-head">
        <h2 className="home-title" id="packaging-title">
          Empaque y Presentación
        </h2>
        <p className="home-sub">Todos nuestros productos incluyen:</p>
      </div>

      <div className="packaging-showcase__grid">
        {PACKAGING_ITEMS.map((item, index) => (
          <article
            key={item.id}
            className="packaging-showcase__card"
            data-reveal
            style={{ "--reveal-delay": `${index * 80}ms` }}
          >
            <div className="packaging-showcase__image-wrap">
              <img
                src={item.image}
                alt={item.label}
                className="packaging-showcase__image"
                loading="lazy"
              />
            </div>
            <h3 className="packaging-showcase__label">{item.label}</h3>
          </article>
        ))}
      </div>
    </section>
  );
}
