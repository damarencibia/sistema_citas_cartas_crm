<template>
  <footer class="nx-footer">
    <div class="nx-container">
      <div class="nx-footer__top">
        <div class="nx-footer__brand">
          <a href="#top" class="nx-footer__brand-row" aria-label="Nexo — inicio">
            <span class="nx-footer__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                <path d="M4 20V4l16 16V4" stroke="currentColor" stroke-width="2.1"
                  stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="nx-footer__name">Nexo</span>
          </a>
          <p class="nx-footer__slogan">GESTIONA CON HONESTIDAD</p>
        </div>

        <blockquote class="nx-footer__quote">
          «La mejor herramienta es la que te devuelve tiempo para lo que importa:
          tus clientes.»
          <cite>— Nexo</cite>
        </blockquote>
      </div>

      <div class="nx-footer__columns">
        <div v-for="col in columns" :key="col.title" class="nx-footer__col">
          <p class="nx-footer__col-title">{{ col.title }}</p>
          <ul>
            <li v-for="link in col.links" :key="link.label">
              <component
                :is="link.to ? 'router-link' : 'a'"
                v-bind="link.to ? { to: link.to } : { href: link.href, target: link.href?.startsWith('http') ? '_blank' : undefined, rel: link.href?.startsWith('http') ? 'noopener' : undefined }"
                class="nx-footer__link"
              >
                {{ link.label }}
              </component>
            </li>
          </ul>
        </div>
      </div>

      <div class="nx-footer__bottom">
        <p>© {{ year }} Nexo Platform. Todos los derechos reservados.</p>
        <div class="nx-footer__legal">
          <a href="#terminos" @click.prevent>Términos de servicio</a>
          <a href="#privacidad" @click.prevent>Política de privacidad</a>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
interface FooterLink {
  label: string;
  to?: string;
  href?: string;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

const year = new Date().getFullYear();

const columns: FooterColumn[] = [
  {
    title: 'Producto',
    links: [
      { label: 'Funciones', href: '#funciones' },
      { label: 'Cómo funciona', href: '#como-funciona' },
      { label: 'La plataforma', href: '#plataforma' },
    ],
  },
  {
    title: 'Compañía',
    links: [
      { label: 'Sobre Nexo', href: '#plataforma' },
      { label: 'Contacto', href: 'mailto:hola@nexo.app' },
      { label: 'Comenzar', to: '/auth/register' },
    ],
  },
  {
    title: 'Acceso',
    links: [
      { label: 'Iniciar sesión', to: '/auth/login' },
      { label: 'Crear cuenta', to: '/auth/register' },
    ],
  },
  {
    title: 'Conectar',
    links: [
      { label: 'Instagram', href: 'https://instagram.com' },
      { label: 'Twitter', href: 'https://twitter.com' },
      { label: 'LinkedIn', href: 'https://linkedin.com' },
    ],
  },
];
</script>

<style scoped>
.nx-footer {
  background: var(--nx-paper);
  border-top: 1px solid var(--nx-gray-200);
  padding-block: clamp(52px, 7vw, 84px) 34px;
}

.nx-footer__top {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px;
  align-items: start;
  padding-bottom: clamp(40px, 5vw, 60px);
  border-bottom: 1px solid var(--nx-gray-200);
}

.nx-footer__brand-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--nx-ink);
  text-decoration: none;
}

.nx-footer__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1.5px solid var(--nx-ink);
  border-radius: 8px;
}

.nx-footer__name {
  font-weight: 700;
  font-size: 1.1rem;
  letter-spacing: -0.02em;
}

.nx-footer__slogan {
  margin: 14px 0 0;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: var(--nx-gray-500);
}

.nx-footer__quote {
  margin: 0;
  font-size: clamp(1rem, 1.7vw, 1.28rem);
  line-height: 1.5;
  letter-spacing: -0.01em;
  color: var(--nx-ink-soft);
  max-width: 40ch;
}

.nx-footer__quote cite {
  display: block;
  margin-top: 12px;
  font-size: 12px;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.nx-footer__columns {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 28px;
  padding-block: clamp(36px, 4.5vw, 54px);
}

.nx-footer__col-title {
  margin: 0 0 16px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.nx-footer__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 11px;
}

.nx-footer__link {
  font-size: 0.92rem;
  color: var(--nx-ink-soft);
  text-decoration: none;
  transition: color 0.16s ease;
}

.nx-footer__link:hover {
  color: var(--nx-gray-500);
}

.nx-footer__bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-top: 26px;
  border-top: 1px solid var(--nx-gray-200);
  font-size: 12.5px;
  color: var(--nx-gray-500);
}

.nx-footer__bottom p {
  margin: 0;
}

.nx-footer__legal {
  display: flex;
  gap: 22px;
}

.nx-footer__legal a {
  color: var(--nx-gray-500);
  text-decoration: none;
  transition: color 0.16s ease;
}

.nx-footer__legal a:hover {
  color: var(--nx-ink);
}

@media (max-width: 760px) {
  .nx-footer__top {
    grid-template-columns: 1fr;
  }

  .nx-footer__columns {
    grid-template-columns: 1fr 1fr;
    gap: 26px;
  }
}
</style>
