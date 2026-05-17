import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

interface ImageCarouselProps {
  images?: string[];
  title?: string;
  subtitle?: string;
}

const ImageCarousel: React.FC<ImageCarouselProps> = ({ 
  images = [], 
  title = "Seasonal Special Offer", 
  subtitle = "Get up to 20% off on all artisanal tea sets this week." 
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Jika tidak ada gambar, jangan tampilkan apa-apa
  if (!images || images.length === 0) return null;

  const next = () => setCurrentIndex((prev) => (prev + 1) % images.length);
  const prev = () => setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);

  useEffect(() => {
    const timer = setInterval(next, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full h-48 md:h-64 overflow-hidden rounded-2xl group">
      <div 
        className="flex transition-transform duration-700 ease-in-out h-full"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {images.map((img, i) => (
          <div key={i} className="min-w-full h-full relative">
            <img 
              src={img} 
              alt={`Promo ${i + 1}`} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-8">
              <div className="text-white">
                <h3 className="text-2xl font-bold mb-1">{title}</h3>
                <p className="opacity-90">{subtitle}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <button 
        onClick={prev}
        className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 backdrop-blur-md text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <ChevronLeft size={24} />
      </button>
      <button 
        onClick={next}
        className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 backdrop-blur-md text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <ChevronRight size={24} />
      </button>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
        {images.map((_, i) => (
          <button 
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={cn(
              "w-2 h-2 rounded-full transition-all",
              currentIndex === i ? "bg-white w-6" : "bg-white/40"
            )}
          />
        ))}
      </div>
    </div>
  );
};

export default ImageCarousel;
