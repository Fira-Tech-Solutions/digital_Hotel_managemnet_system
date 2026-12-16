import { ConciergeBell, Building2, Briefcase, UtensilsCrossed, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { services } from '../data/siteData';

const iconMap: Record<string, ReactNode> = {
  ConciergeBell: <ConciergeBell className="w-5 h-5 text-[#3D4F24]" />,
  Building2: <Building2 className="w-5 h-5 text-[#3D4F24]" />,
  Briefcase: <Briefcase className="w-5 h-5 text-[#3D4F24]" />,
  DiningCare: <UtensilsCrossed className="w-5 h-5 text-[#3D4F24]" />,
};

export default function ServicesPage() {
  return (
    <div className="bg-white text-[#1F2912]">
      <PageHero
        title="Hotel Services & Conveniences"
        subtitle="24-hour front desk, free secure parking, elevator access, landscaped garden, laundry service, and luggage storage."
        image="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80"
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 border-t border-[#E2E5DE] pt-12">
          {services.map((category) => (
            <div key={category.category} className="space-y-5 pb-8 border-b border-[#E2E5DE]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#F4F5F2] border border-[#E2E5DE] flex items-center justify-center">
                  {iconMap[category.icon]}
                </div>
                <h2 className="font-display text-2xl text-[#1F2912] font-semibold">
                  {category.category}
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {category.items.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-[#3D4F24] text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#5D7430] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-20 px-6 bg-[#F4F5F2] border-t border-[#E2E5DE] text-center">
        <div className="max-w-2xl mx-auto">
          <SectionHeader
            title="Need Special Arrangements?"
            subtitle="Our 24-hour Front Desk is always ready to assist with luggage storage, laundry, room service, or group event coordination."
          />
          <Button variant="primary" href="/contact">
            Contact 24h Front Desk
          </Button>
        </div>
      </section>
    </div>
  );
}
