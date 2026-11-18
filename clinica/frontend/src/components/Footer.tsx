import { Link } from "react-router-dom";
import { site } from "@/lib/site";
import { Logo } from "./Logo";
import { Copyright } from "lucide-react";
import { useCookieConsent } from "@/components/CookieConsent";

export function Footer() {
  const { openPreferences } = useCookieConsent();

  return (
    <footer className="bg-[#F5EFE6]">
      <div className="grid grid-cols-1 md:grid-cols-3 items-center gap-6 md:gap-0 py-8 px-8 lg:px-24">
        <div className="flex flex-wrap justify-center md:justify-start gap-6 md:gap-10">
          <Link
            to="/servicos"
            className="text-xs tracking-widest font-light text-[#93714B] hover:underline underline-offset-4"
          >
            SERVIÇOS
          </Link>
          <Link
            to="/reservar"
            className="text-xs tracking-widest font-light text-[#93714B] hover:underline underline-offset-4"
          >
            MARCAÇÃO
          </Link>
          <Link
            to="/espaco"
            className="text-xs tracking-widest font-light text-[#93714B] hover:underline underline-offset-4"
          >
            O ESPAÇO
          </Link>
          <Link
            to="/contactos"
            className="text-xs tracking-widest font-light text-[#93714B] hover:underline underline-offset-4"
          >
            CONTACTOS
          </Link>
        </div>

        <div className="flex justify-center">
          <Link to="/" aria-label="Página inicial">
            <Logo />
          </Link>
        </div>

        <div className="flex justify-center md:justify-end items-center gap-4">
          {site.instagramUrl ? <a
            href={site.instagramUrl}
            aria-label="Instagram da clínica"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#93714B] hover:text-[#795A37] transition"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
            </svg>
          </a> : <span className="text-[#93714B]" aria-label="Instagram ainda não disponível" title="Instagram ainda não disponível">            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
            </svg>
          </span>}
          <a
            href={`https://wa.me/${site.phone.replace(/\D/g, '').replace(/^(?!351)/, '351')}`}
            aria-label="Contactar a clínica por WhatsApp"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#93714B] hover:text-[#795A37] transition"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
            </svg>
          </a>
        </div>
      </div>

      <div className="mx-8 lg:mx-24 border-t border-[#93714B]/20" />

      <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-6 px-8 lg:px-24">
        <div className="flex items-center gap-1 text-xs text-[#93714B] font-light">
          <span>{new Date().getFullYear()}</span>
          <Copyright size={12} strokeWidth={1.5} />
          <span>{site.name}</span>
        </div>

        <div className="flex flex-wrap justify-center md:justify-end gap-4 md:gap-6">
          <button
            type="button"
            onClick={openPreferences}
            className="text-[10px] md:text-xs tracking-wide cursor-pointer font-light text-[#93714B] hover:underline underline-offset-4"
          >
            Gerir cookies
          </button>
          {[
            'Termos e condições',
            'Política de privacidade',
            'Política de cookies',
            'Política de Envio',
            'Devoluções e reembolsos',
            'Livro de reclamações',
          ].map(label => <span key={label} aria-disabled="true" title="Documento ainda não disponibilizado pela clínica" className="text-[10px] md:text-xs tracking-wide font-light text-[#93714B]">{label}</span>)}
        </div>
      </div>
    </footer>
  );
}
