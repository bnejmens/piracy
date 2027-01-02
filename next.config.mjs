/** @type {import('next').NextConfig} */
const nextConfig = {
  // Consolidate only the public homepage. Keep legacy auth and member links intact.
  async redirects() {
    return [
      {
        source: '/',
        has: [{ type: 'host', value: 'piracy-seven\\.vercel\\.app' }],
        destination: 'https://always-rp.vercel.app/',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path((?!(?:wiki(?:/fiche/[a-z0-9-]+)?|visite|dashboard|rp(?:/scene)?|members|offrecords|univers|personnages|reglement|fonctionnement|rejoindre|robots[.]txt|sitemap[.]xml)/?$).+)',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ]
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' }, // autorise Supabase
    ],
  },
};

export default nextConfig;
