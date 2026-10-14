import React from 'react';
import { X, MapPin, Navigation, Calendar } from 'lucide-react';

interface LocationMapViewProps {
  onClose: () => void;
}

const LOCATIONS = [
  {
    name: 'Горная баня «Аибга»',
    zone: 'Красная Поляна',
    desc: 'Видовые чаны на высоте 960м, реликтовый лес, авторские травяные чаи',
    nextEvent: 'Люксовый банный пикник (23 МАР)',
    coords: '43.6841, 40.2582'
  },
  {
    name: 'Ресторан «D.O.M» & Морпорт',
    zone: 'Центр Сочи',
    desc: 'Панорамная терраса с видом на яхтенную марину, место бизнес-завтраков',
    nextEvent: 'Бизнес-завтрак: Инвестиции и AI (27 МАР)',
    coords: '43.5815, 39.7189'
  },
  {
    name: 'Пик «Роза Хутор 2320м»',
    zone: 'Роза Хутор',
    desc: 'Чайные церемонии в облаках, горный закат и стратегические сессии',
    nextEvent: 'Горный выезд на закат (30 МАР)',
    coords: '43.6258, 40.3114'
  },
  {
    name: 'Шале «Brunello»',
    zone: 'Эстосадок',
    desc: 'Камерные закрытые ужины резидентов статуса VIP и Амбассадор',
    nextEvent: 'VIP Закрытый ужин клуба (05 АПР)',
    coords: '43.6849, 40.2641'
  }
];

export const LocationMapView: React.FC<LocationMapViewProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="luxury-card p-5 max-w-sm w-full space-y-4 border border-gold shadow-2xl animate-in zoom-in-95 duration-150 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-base">🗺️</span>
            <div>
              <h3 className="text-xs font-black uppercase text-white tracking-wide">
                КАРТА ЛОКАЦИЙ ВСТРЕЧ
              </h3>
              <div className="text-[10px] text-gold">Большой Сочи и Красная Поляна</div>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        {/* Visual Map Graphic */}
        <div className="relative h-36 rounded-xl overflow-hidden border border-gold/30">
          <img
            src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=600&q=80"
            alt="Карта Сочи"
            className="w-full h-full object-cover brightness-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 p-3 flex flex-col justify-end">
            <div className="text-[10px] text-gold font-bold flex items-center gap-1">
              <Navigation size={11} />
              <span>4 клубные точки в Сочи и Горах</span>
            </div>
          </div>
        </div>

        {/* Locations List */}
        <div className="space-y-2.5">
          {LOCATIONS.map((loc, i) => (
            <div key={i} className="p-3 bg-[#121417] rounded-xl border border-zinc-800 space-y-1">
              <div className="flex items-start justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1">
                  <MapPin size={13} className="text-red-400 shrink-0" />
                  <span>{loc.name}</span>
                </span>
                <span className="text-[9px] bg-gold/15 text-gold border border-gold/40 px-1.5 py-0.2 rounded font-bold">
                  {loc.zone}
                </span>
              </div>
              <div className="text-[10px] text-zinc-300">{loc.desc}</div>
              <div className="text-[10px] text-emerald-400 font-semibold pt-1 flex items-center gap-1">
                <Calendar size={11} />
                <span>{loc.nextEvent}</span>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-zinc-800 text-white rounded-xl text-xs font-bold hover:bg-zinc-700"
        >
          Вернуться на Главную
        </button>
      </div>
    </div>
  );
};
