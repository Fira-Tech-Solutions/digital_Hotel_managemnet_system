import { useParams, Link } from 'react-router-dom';
import { Clock, Banknote, Check } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { experiences } from '../data/siteData';
import { formatETB } from '../lib/api';

export function ExperiencesPage() {
  return (
    <div className="bg-[#F4F5F2] text-[#1F2912]">
      <PageHero
        eyebrow="Curated Packages"
        title="Stay & Dining Packages"
        subtitle="Tailored packages for Aba Gadaa Conference Center delegates, weekend families, and wellness guests."
        image="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80"
      />
      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-8">
            {experiences.map((exp) => (
              <Link
                key={exp.id}
                to={`/experiences/${exp.id}`}
                className="group rounded-2xl bg-white border border-[#3D4F24]/15 hover:border-[#3D4F24]/45 shadow-xs hover:shadow-xl overflow-hidden transition-all duration-300"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img
                    src={exp.image}
                    alt={exp.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1F2912]/65 to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 rounded-full bg-[#1F2912]/80 backdrop-blur-sm text-[10px] text-[#F6CE55] font-semibold tracking-[0.15em] uppercase">
                      {exp.category}
                    </span>
                  </div>
                </div>
                <div className="p-6 sm:p-7">
                  <h3 className="font-display text-2xl text-[#1F2912] font-semibold mb-2 group-hover:text-[#3D4F24] transition-colors">
                    {exp.name}
                  </h3>
                  <div className="flex items-center gap-4 text-[#5A634A] text-xs font-medium mb-3">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#E59A1C]" /> {exp.duration}
                    </span>
                    <span className="flex items-center gap-1">
                      <Banknote className="w-3.5 h-3.5 text-[#E59A1C]" /> From {formatETB(exp.price)}
                    </span>
                  </div>
                  <p className="text-[#5A634A] text-sm leading-relaxed line-clamp-2">{exp.description}</p>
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
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F2]">
        <div className="text-center">
          <h1 className="font-display text-4xl text-[#1F2912] mb-4">Package Not Found</h1>
          <Button variant="primary" href="/experiences">
            View All Packages
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F5F2] text-[#1F2912]">
      <PageHero eyebrow={exp.category} title={exp.name} image={exp.image} />
      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-4xl mx-auto rounded-2xl bg-white border border-[#3D4F24]/15 shadow-sm p-8 sm:p-10">
          <div className="flex flex-wrap gap-6 mb-8 pb-6 border-b border-[#3D4F24]/15">
            <div className="flex items-center gap-2 text-[#3D4F24] text-sm font-medium">
              <Clock className="w-4 h-4 text-[#E59A1C]" /> {exp.duration}
            </div>
            <div className="flex items-center gap-2 text-[#3D4F24] text-sm font-medium">
              <Banknote className="w-4 h-4 text-[#E59A1C]" /> From {formatETB(exp.price)}
            </div>
          </div>
          <p className="text-[#5A634A] text-base leading-relaxed mb-8">{exp.description}</p>
          <h3 className="font-display text-xl text-[#1F2912] font-semibold mb-4">What&apos;s Included</h3>
          <ul className="space-y-3 mb-10">
            {exp.includes.map((item) => (
              <li key={item} className="flex items-center gap-3 text-[#3D4F24] text-sm">
                <Check className="w-4 h-4 text-[#5D7430] shrink-0" /> {item}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" href="/booking">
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
