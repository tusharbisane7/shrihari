
import { UtensilsCrossed } from 'lucide-react';

interface BrandProps {
  name?: string;
}

export default function Brand({ name = 'QR Dine' }: BrandProps) {
  return (
    <div className="brand">
      <span className="brand-mark">
        <UtensilsCrossed size={18} />
      </span>

      <span>{name}</span>
    </div>
  );
}
