import { ConciergeBell, Building2, Briefcase, UtensilsCrossed, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { services } from '../data/siteData';

const iconMap: Record<string, ReactNode> = {
  ConciergeBell: <ConciergeBell className="w-5 h-5 text-[#162436]" />,
  Building2: <Building2 className="w-5 h-5 text-[#162436]" />,
  Briefcase: <Briefcase className="w-5 h-5 text-[#162436]" />,
  DiningCare: <UtensilsCrossed className="w-5 h-5 text-[#162436]" />,
};

export default function ServicesPage() {
  return (
    <div className="bg-white text-[#0F172A]">
      <PageHero
        title="Business & Guest Essentials"
        subtitle="24-hour front desk, free high-speed Wi-Fi, free private on-site parking, elevator access, business center, laundry service, and luggage storage."
        image="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80"
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 border-t border-[#DCE2EA] pt-12">
          {services.map((category) => (
            <div key={category.category} className="space-y-5 pb-8 border-b border-[#DCE2EA]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#F4F6F9] border border-[#DCE2EA] flex items-center justify-center">
                  {iconMap[category.icon]}
                </div>
                <h2 className="font-display text-2xl text-[#0F172A] font-semibold">
                  {category.category}
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {category.items.map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-[#162436] text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-20 px-6 bg-[#F4F6F9] border-t border-[#DCE2EA] text-center">
        <div className="max-w-2xl mx-auto">
          <SectionHeader
            title="Need Business or Group Arrangements?"
            subtitle="Our 24-hour Front Desk at Wenji Mazoria is ready to assist with luggage storage, laundry service, business center access, or workshop coordination."
          />
          <Button variant="gold" href="/contact">
            Contact 24h Front Desk
          </Button>
        </div>
      </section>
    </div>
  );
}
