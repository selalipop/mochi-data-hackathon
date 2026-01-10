import { type ComponentType, useEffect, useState } from "react";

const COVERS = [
  "/covers/heavy_armor_soft_soil.webp",
  "/covers/unspeakable_embrace.webp",
  "/covers/support_role.webp",
  "/covers/im_the_vil.webp",
  "/covers/modern_man.webp",
  "/covers/beserkers_coffee.webp",
  "/covers/plus_one.webp",
  "/covers/the_quiet_sector.webp",
  "/covers/moon_light.webp",
  "/covers/subway_valk.webp",
];

interface MarqueeProps {
  className?: string;
  children: React.ReactNode;
}

export function CoverMarquee() {
  //TODO: Proper lazy loading, quick fix for now
  const [Marquee, setMarquee] = useState<ComponentType<MarqueeProps> | null>(null);

  useEffect(() => {
    void import("react-fast-marquee").then((mod) => {
      setMarquee(() => mod.default);
    });
  }, []);

  return (
    <div className="h-full w-full flex align-items-center justify-center">
      {Marquee ? (
        <Marquee className="overflow-hidden w-full">
          {COVERS.map((src) => (
            <div
              key={src}
              className="h-45 xs:h-68 sm:max-h-50 aspect-2/3 shrink-0 mx-1.5 touch-none"
              style={{
                WebkitTouchCallout: "none",
                WebkitUserSelect: "none",
              }}
            >
              <img src={src} alt="" className="rounded-md h-full w-full object-cover touch-none" />
            </div>
          ))}
        </Marquee>
      ) : (
        <div className="h-45 xs:h-68 sm:max-h-50 w-full" />
      )}
    </div>
  );
}
