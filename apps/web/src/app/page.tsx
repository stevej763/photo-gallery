const featuredPhotos = [
  { id: "shore", alt: "Waves meeting a rocky coastline", className: "photo photoTall" },
  { id: "field", alt: "A field in warm afternoon light", className: "photo" },
  { id: "city", alt: "An urban street at dusk", className: "photo photoWide" },
  { id: "forest", alt: "A forest path", className: "photo" },
  { id: "portrait", alt: "Portrait in natural light", className: "photo photoTall" },
];

export default function Home() {
  return (
    <main>
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE'S PHOTOS</a>
        <nav aria-label="Main navigation"><a href="#work">Work</a><a href="#about">About</a></nav>
      </header>
      <section className="intro" id="work">
        <p className="eyebrow">Selected work / 2026</p>
        <h1>Light, place,<br />and a little time.</h1>
      </section>
      <section className="gallery" aria-label="Featured photographs">
        {featuredPhotos.map((photo) => <article className={photo.className} key={photo.id} aria-label={photo.alt}><span>{photo.id}</span></article>)}
      </section>
      <footer id="about"><p>Available for editorial and personal projects.</p><a href="mailto:hello@example.com">hello@example.com</a></footer>
    </main>
  );
}
