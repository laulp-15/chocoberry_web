import { createPortal } from "react-dom";
import { SOCIAL_LINKS } from "../../../shared/constants/socialLinks";
import "./HomeSocialRail.css";

export default function HomeSocialRail() {
  return createPortal(
    <aside className="home-social-rail" aria-label="Redes sociales">
      {SOCIAL_LINKS.map((social) => (
        <a
          key={social.id}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          title={social.title}
          aria-label={social.label}
        >
          <i className={social.icon} />
        </a>
      ))}
    </aside>,
    document.body
  );
}
