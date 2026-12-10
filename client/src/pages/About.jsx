import { Link } from 'react-router-dom'
import {
  ABOUT_VALUES,
  BAKERS_TEAM,
  NUMBERS_STRIP,
  BAKING_PROCESS,
  TESTIMONIALS,
} from '../data/siteContent'
import Footer from '../components/Footer'

export default function About() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-9 pb-16 space-y-12 sm:space-y-16">
        {/* 1. HERO SECTION */}
        <section
          className="relative rounded-3xl border overflow-hidden p-8 sm:p-12 lg:p-16 text-center"
          style={{
            background:
              'linear-gradient(135deg, rgba(253, 236, 226, 0.96) 0%, rgba(255, 248, 245, 0.96) 100%)',
            borderColor: 'var(--border-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="max-w-2xl mx-auto">
            <div
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em] mb-3"
              style={{
                backgroundColor: '#f5dac9',
                color: 'var(--accent-brown)',
              }}
            >
              <span aria-hidden="true">✦</span>
              <span>Est. 2018 • Baluwatar, Kathmandu Hearth</span>
            </div>
            <h1
              className="font-serif-editorial text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-none mb-4"
              style={{ color: 'var(--text-primary)' }}
            >
              Our{' '}
              <span
                className="italic font-normal"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Story.
              </span>
            </h1>
            <p
              className="text-xs sm:text-sm lg:text-base leading-relaxed max-w-xl mx-auto"
              style={{ color: 'var(--text-secondary)' }}
            >
              Born from a devotion to unhurried wild fermentation, heirloom whole grains, and
              vintage celebratory cake craft—baked warmly in small batches every single morning.
            </p>
          </div>
        </section>

        {/* 2. STORY SECTION (Two-Column Layout) */}
        <section aria-labelledby="story-heading" className="atelier-card p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border aspect-[4/3] bg-[#f3e3d8]">
                <img
                  src="/team/hearth-story.jpg"
                  alt="Artisanal cake and heritage pastry resting on stoneware at Baker's Den"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <span
                  className="absolute bottom-3 left-3 px-3 py-1 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'rgba(255, 249, 245, 0.92)',
                    color: 'var(--accent-brown)',
                  }}
                >
                  48-Hour Slow Proofing &amp; Stoneground Flour
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <span
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                From Hearth to Celebration Table
              </span>
              <h2
                id="story-heading"
                className="font-serif-editorial text-3xl sm:text-4xl font-bold leading-tight"
              >
                Crafted slowly with heritage grains, cultured butter, and botanical reductions.
              </h2>
              <p
                className="text-xs sm:text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                Baker&rsquo;s Den began in 2018 as a four-table neighbourhood bakehouse in
                Baluwatar, Kathmandu with a single stone-deck oven and a 12-year-old wild levain
                starter. While commercial bakeries chased shelf life and artificial fondants, we
                returned to time-honoured methods: milling organic Emmer and Sharbati wheat,
                churning grass-fed cultured butter, and simmering seasonal orchard fruits into
                fragrant compotes.
              </p>
              <p
                className="text-xs sm:text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                Today, our morning hearth drops pair 27-layer laminated croissants and blistered
                sourdough boules with our Bespoke Cake Atelier—where every tiered celebration
                cake is layered to order, naturally tinted with botanical extracts, and finished
                with hand-piped Lambeth scrolls.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to="/shop"
                  className="btn-primary-atelier px-5 py-2.5 text-xs inline-flex items-center justify-center"
                >
                  Explore Morning Bakes
                </Link>
                <Link
                  to="/custom-cakes"
                  className="btn-pill-toggle min-h-[44px] px-5 py-2.5 text-xs border inline-flex items-center justify-center"
                  style={{
                    borderColor: 'var(--border-selected)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Visit Cake Atelier &rarr;
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3. VALUES SECTION (4 Cards with Icons) */}
        <section aria-labelledby="values-heading">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Our Philosophy
            </span>
            <h2
              id="values-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-1"
            >
              The Baker&rsquo;s Den Standard
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ABOUT_VALUES.map((item) => (
              <article
                key={item.id}
                className="atelier-card p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-lg mb-4"
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--accent-terracotta)',
                  }}
                  aria-hidden="true"
                >
                  {item.icon}
                </div>
                <h3 className="font-serif-editorial text-xl font-bold mb-2">{item.title}</h3>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. MEET THE BAKERS (3 Team Member Cards) */}
        <section aria-labelledby="team-heading">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Hands Behind the Hearth
            </span>
            <h2
              id="team-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-1"
            >
              Meet the Bakers
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {BAKERS_TEAM.map((member) => (
              <article
                key={member.id}
                className="atelier-card overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#f3e3d8]">
                  <img
                    src={member.image}
                    alt={`${member.name} — ${member.role}`}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <span
                    className="block text-[10px] font-bold uppercase tracking-wider mb-1"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    {member.role}
                  </span>
                  <h3 className="font-serif-editorial text-2xl font-bold mb-2">
                    {member.name}
                  </h3>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {member.bio}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 5. NUMBERS STRIP */}
        <section
          aria-label="Bakery Milestones"
          className="rounded-3xl border p-6 sm:p-10"
          style={{
            backgroundColor: 'var(--bg-callout)',
            borderColor: '#edd0be',
          }}
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
            {NUMBERS_STRIP.map((stat) => (
              <div key={stat.id} className="space-y-1">
                <span
                  className="block font-serif-editorial text-4xl sm:text-5xl font-bold"
                  style={{ color: 'var(--accent-brown)' }}
                >
                  {stat.value}
                </span>
                <span
                  className="block text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 6. PROCESS (4-Step Row: Choose, Bake, Decorate, Deliver) */}
        <section aria-labelledby="process-heading">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              How We Craft
            </span>
            <h2
              id="process-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-1"
            >
              Our Four-Step Atelier Process
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BAKING_PROCESS.map((item) => (
              <article
                key={item.step}
                className="atelier-card p-6 relative flex flex-col justify-between"
              >
                <div>
                  <span
                    className="font-serif-editorial italic text-3xl font-bold block mb-2"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    {item.step}
                  </span>
                  <h3 className="font-serif-editorial text-2xl font-bold mb-2">
                    {item.title}
                  </h3>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 7. TESTIMONIALS (3 Customer Reviews with Star Ratings) */}
        <section aria-labelledby="testimonials-heading">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--accent-terracotta)' }}
            >
              Words From Our Patrons
            </span>
            <h2
              id="testimonials-heading"
              className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-1"
            >
              Celebrations Shared With Us
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {TESTIMONIALS.map((review) => (
              <article
                key={review.id}
                className="atelier-card p-6 flex flex-col justify-between"
              >
                <div>
                  <div
                    className="flex items-center gap-1 text-sm mb-3"
                    style={{ color: '#d97706' }}
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <span key={idx} aria-hidden="true">
                        ★
                      </span>
                    ))}
                  </div>
                  <blockquote
                    className="text-xs sm:text-sm italic leading-relaxed mb-4"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <div
                  className="pt-3 border-t"
                  style={{ borderColor: 'var(--border-light)' }}
                >
                  <p className="text-xs font-bold">{review.name}</p>
                  <p className="text-[11px]" style={{ color: 'var(--accent-terracotta)' }}>
                    {review.occasion}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 8. CTA BANNER */}
        <section
          className="rounded-3xl border p-8 sm:p-12 text-center"
          style={{
            backgroundColor: 'var(--bg-callout)',
            borderColor: '#edd0be',
          }}
        >
          <span
            className="inline-block text-[10px] font-bold uppercase tracking-widest mb-2"
            style={{ color: 'var(--accent-terracotta)' }}
          >
            Fresh From Our Hearth to Yours
          </span>
          <h2 className="font-serif-editorial text-3xl sm:text-4xl font-bold mb-3">
            Ready to taste the Baker&rsquo;s Den difference?
          </h2>
          <p
            className="text-xs sm:text-sm max-w-lg mx-auto mb-6 leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Reserve today&rsquo;s small-batch pastries and sourdough loaves, or craft a
            one-of-a-kind celebratory centerpiece in our Custom Cake Atelier.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/shop"
              className="btn-primary-atelier px-7 py-3.5 text-xs sm:text-sm inline-flex items-center justify-center w-full sm:w-auto"
            >
              Hungry? Browse the Shop
            </Link>
            <Link
              to="/custom-cakes"
              className="btn-pill-toggle min-h-[44px] px-7 py-3.5 text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 w-full sm:w-auto"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-selected)',
                color: 'var(--accent-brown)',
              }}
            >
              <span aria-hidden="true">✦</span>
              <span>Design a Custom Cake</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

