import { useParams, Link } from 'react-router-dom';
import { Clock, Banknote, Check } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { experiences } from '../data/siteData';
import { formatETB } from '../lib/api';

export function ExperiencesPage() {
  return (
    <div className="bg-[#F4F6F9] text-[#0F172A]">
      <PageHero
        eyebrow="Curated Packages"
        title="Stay, Conference & Dining Packages"
        subtitle="Tailored packages for workshop delegates, corporate seminar teams, and weekend balcony stays at Wenji Mazoria, Adama."
        image="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80"
      />
      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-8">
            {experiences.map((exp) => (
              <Link
                key={exp.id}
                to={`/experiences/${exp.id}`}
                className="group rounded-2xl bg-white border border-[#DCE2EA] hover:border-[#274060]/45 shadow-xs hover:shadow-xl overflow-hidden transition-all duration-300"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img
                    src={exp.image}
                    alt={exp.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#162436]/65 to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 rounded-full bg-[#162436]/85 backdrop-blur-sm text-[10px] text-[#E89B4B] font-semibold tracking-[0.15em] uppercase">
                      {exp.category}
                    </span>
                  </div>
                </div>
                <div className="p-6 sm:p-7">
                  <h3 className="font-display text-2xl text-[#0F172A] font-semibold mb-2 group-hover:text-[#274060] transition-colors">
                    {exp.name}
                  </h3>
                  <div className="flex items-center gap-4 text-[#475569] text-xs font-medium mb-3 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C26D1F]" /> {exp.duration}
                    </span>
                    <span className="flex items-center gap-1">
                      <Banknote className="w-3.5 h-3.5 text-[#C26D1F]" /> From {formatETB(exp.price)}
                    </span>
                  </div>
                  <p className="text-[#475569] text-sm leading-relaxed line-clamp-2">{exp.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function ExperienceDetailPage() {
  const { id } = useParams();
  const exp = experiences.find((e) => e.id === id);

  if (!exp) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <div className="text-center">
          <h1 className="font-display text-4xl text-[#0F172A] mb-4">Package Not Found</h1>
          <Button variant="primary" href="/experiences">
            View All Packages
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F6F9] text-[#0F172A]">
      <PageHero eyebrow={exp.category} title={exp.name} image={exp.image} />
      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-4xl mx-auto rounded-2xl bg-white border border-[#DCE2EA] shadow-sm p-8 sm:p-10">
          <div className="flex flex-wrap gap-6 mb-8 pb-6 border-b border-[#DCE2EA] tabular-nums">
            <div className="flex items-center gap-2 text-[#162436] text-sm font-medium">
              <Clock className="w-4 h-4 text-[#C26D1F]" /> {exp.duration}
            </div>
            <div className="flex items-center gap-2 text-[#162436] text-sm font-medium">
              <Banknote className="w-4 h-4 text-[#C26D1F]" /> From {formatETB(exp.price)}
            </div>
          </div>
          <p className="text-[#475569] text-base leading-relaxed mb-8">{exp.description}</p>
          <h3 className="font-display text-xl text-[#0F172A] font-semibold mb-4">What&apos;s Included</h3>
          <ul className="space-y-3 mb-10">
            {exp.includes.map((item) => (
              <li key={item} className="flex items-center gap-3 text-[#162436] text-sm">
                <Check className="w-4 h-4 text-[#C26D1F] shrink-0" /> {item}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button variant="gold" href="/booking">
              Reserve This Stay
            </Button>
            <Button variant="secondary" href="/contact">
              Inquire via Front Desk
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
