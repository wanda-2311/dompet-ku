import React from 'react';
import {
  Wallet,
  TrendingUp,
  PlusCircle,
  Utensils,
  ShoppingBag,
  Car,
  Zap,
  HeartPulse,
  GraduationCap,
  Sparkles,
  PiggyBank,
  ShieldCheck,
  CreditCard,
  CalendarClock,
  Receipt,
  Tag,
  ArrowLeftRight,
  Home
} from 'lucide-react';

interface CategoryIconProps {
  name?: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name = 'receipt', className = 'w-4 h-4' }) => {
  switch (name) {
    case 'wallet':
      return <Wallet className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'plus-circle':
      return <PlusCircle className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'graduation-cap':
      return <GraduationCap className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'piggy-bank':
      return <PiggyBank className={className} />;
    case 'shield-check':
      return <ShieldCheck className={className} />;
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'calendar-clock':
      return <CalendarClock className={className} />;
    case 'transfer':
      return <ArrowLeftRight className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'tag':
      return <Tag className={className} />;
    default:
      return <Receipt className={className} />;
  }
};
