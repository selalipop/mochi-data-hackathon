import { createFileRoute } from "@tanstack/react-router";
import { ScenarioCard, type ScenarioCardProps } from "@/ui/scenario/ScenarioCard";

export const Route = createFileRoute("/_layout/scenario-variants")({
  component: ScenarioVariantsPage,
});

// Scenario data based on actual covers
const scenarios = [
  {
    id: "berserkers-coffee",
    title: "Berserker's Coffee",
    cover_image: "/covers/beserkers_coffee.webp",
    tagline:
      "When a legendary Viking warrior retires to open a coffee shop in modern Brooklyn, he discovers that the hardest battles aren't fought with axes.",
    category: "Comedy",
    tags: ["Fantasy", "Slice of Life", "Urban"],
    word_count: 1250000,
  },
  {
    id: "heavy-armor-soft-soil",
    title: "Heavy Armor, Soft Soil",
    cover_image: "/covers/heavy_armor_soft_soil.webp",
    tagline:
      "A disgraced knight finds redemption not on the battlefield, but tending the fields of a small farming village that doesn't know his past.",
    category: "Fantasy",
    tags: ["Drama", "Farming", "Redemption"],
    word_count: 890000,
  },
  {
    id: "im-the-villain",
    title: "I'm the Villainess, So I'm Buying The Final Boss",
    cover_image: "/covers/im_the_vil.webp",
    tagline:
      "Reincarnated as the story's main antagonist, I'm supposed to be defeated by the hero. But what if I don't want to play along?",
    category: "Isekai",
    tags: ["Fantasy", "Comedy", "Reincarnation"],
    word_count: 2430000,
  },
  {
    id: "modern-man",
    title: "Modern Man",
    cover_image: "/covers/modern_man.webp",
    tagline:
      "In a world where everyone has superpowers, being completely ordinary is the most dangerous thing you can be.",
    category: "Urban Fantasy",
    tags: ["Contemporary", "Superpowers", "Thriller"],
    word_count: 167000,
  },
  {
    id: "moonlight",
    title: "Moonlight",
    cover_image: "/covers/moon_light.webp",
    tagline:
      "Every full moon, she transforms. But it's not into a werewolf—it's into the person she used to be before the accident.",
    category: "Romance",
    tags: ["Fantasy", "Mystery", "Drama"],
    word_count: 542000,
  },
  {
    id: "plus-one",
    title: "Plus One",
    cover_image: "/covers/plus_one.webp",
    tagline:
      "Hired to be a professional wedding date, he never expected to fall for the bride's sister at every single event.",
    category: "Romance",
    tags: ["Comedy", "Contemporary", "Wholesome"],
    word_count: 78000,
  },
  {
    id: "subway-valkyrie",
    title: "Subway Valkyrie",
    cover_image: "/covers/subway_valk.webp",
    tagline:
      "She guides souls to the afterlife by day. By night, she's just trying to make her subway commute without being late to her mortal job.",
    category: "Urban Fantasy",
    tags: ["Mythology", "Comedy", "Action"],
    word_count: 1950000,
  },
  {
    id: "support-role",
    title: "Support Role",
    cover_image: "/covers/support_role.webp",
    tagline:
      "Tired of being the healer everyone takes for granted, she quits the hero's party and starts her own adventuring guild for support classes only.",
    category: "Fantasy",
    tags: ["Adventure", "Found Family", "LitRPG"],
    word_count: 3216000,
  },
  {
    id: "the-quiet-sector",
    title: "The Quiet Sector",
    cover_image: "/covers/the_quiet_sector.webp",
    tagline:
      "In the furthest reaches of space where no signals reach, a lone station keeper discovers she's not as alone as she thought.",
    category: "Sci-Fi",
    tags: ["Horror", "Mystery", "Space"],
    word_count: 634000,
  },
  {
    id: "unspeakable-embrace",
    title: "His Unspeakable Embrace",
    cover_image: "/covers/unspeakable_embrace.webp",
    tagline:
      "Falling in love with an eldritch being was never part of the plan, but ancient cosmic horrors have a way of being surprisingly charming.",
    category: "Horror",
    tags: ["Romance", "Dark Fantasy", "Comedy"],
    word_count: 1178000,
  },
] as const satisfies readonly Omit<ScenarioCardProps, "variant">[];

function ScenarioVariantsPage() {
  return (
    <div className="py-8">
      <h1 className="mb-8 text-3xl font-bold text-gray-900 dark:text-white">
        Scenario Card Variants
      </h1>

      {/* Shelf Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Shelf</h2>
        <div className="flex gap-4 md:gap-6 overflow-x-auto pb-4">
          <ScenarioCard {...scenarios[0]} variant="shelf" />
          <ScenarioCard {...scenarios[1]} variant="shelf" />
          <ScenarioCard {...scenarios[2]} variant="shelf" />
          <ScenarioCard {...scenarios[3]} variant="shelf" />
          <ScenarioCard {...scenarios[4]} variant="shelf" />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Ranked Shelf Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Shelf (Ranked)</h2>
        <div className="flex gap-4 md:gap-6 overflow-x-auto pb-4 pt-4">
          <ScenarioCard {...scenarios[0]} variant="shelf" rank={1} />
          <ScenarioCard {...scenarios[1]} variant="shelf" rank={2} />
          <ScenarioCard {...scenarios[2]} variant="shelf" rank={3} />
          <ScenarioCard {...scenarios[3]} variant="shelf" rank={4} />
          <ScenarioCard {...scenarios[4]} variant="shelf" rank={5} />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Standard Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Standard</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6">
          <ScenarioCard {...scenarios[0]} variant="standard" />
          <ScenarioCard {...scenarios[1]} variant="standard" />
          <ScenarioCard {...scenarios[2]} variant="standard" />
          <ScenarioCard {...scenarios[3]} variant="standard" />
          <ScenarioCard {...scenarios[4]} variant="standard" />
          <ScenarioCard {...scenarios[5]} variant="standard" />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Ranked Standard Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
          Standard (Ranked)
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6">
          <ScenarioCard {...scenarios[0]} variant="standard" rank={1} />
          <ScenarioCard {...scenarios[1]} variant="standard" rank={2} />
          <ScenarioCard {...scenarios[2]} variant="standard" rank={3} />
          <ScenarioCard {...scenarios[3]} variant="standard" rank={4} />
          <ScenarioCard {...scenarios[4]} variant="standard" rank={5} />
          <ScenarioCard {...scenarios[5]} variant="standard" rank={6} />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Compact Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Compact</h2>
        <div className="grid grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-6">
          <ScenarioCard {...scenarios[0]} variant="compact" />
          <ScenarioCard {...scenarios[1]} variant="compact" />
          <ScenarioCard {...scenarios[2]} variant="compact" />
          <ScenarioCard {...scenarios[3]} variant="compact" />
          <ScenarioCard {...scenarios[4]} variant="compact" />
          <ScenarioCard {...scenarios[5]} variant="compact" />
          <ScenarioCard {...scenarios[6]} variant="compact" />
          <ScenarioCard {...scenarios[7]} variant="compact" />
          <ScenarioCard {...scenarios[8]} variant="compact" />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Ranked Compact Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
          Compact (Ranked)
        </h2>
        <div className="grid grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-6">
          <ScenarioCard {...scenarios[0]} variant="compact" rank={1} />
          <ScenarioCard {...scenarios[1]} variant="compact" rank={2} />
          <ScenarioCard {...scenarios[2]} variant="compact" rank={3} />
          <ScenarioCard {...scenarios[3]} variant="compact" rank={4} />
          <ScenarioCard {...scenarios[4]} variant="compact" rank={5} />
          <ScenarioCard {...scenarios[5]} variant="compact" rank={6} />
          <ScenarioCard {...scenarios[6]} variant="compact" rank={7} />
          <ScenarioCard {...scenarios[7]} variant="compact" rank={8} />
          <ScenarioCard {...scenarios[8]} variant="compact" rank={9} />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Card Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Card</h2>
        <div className="flex flex-col gap-8 md:grid md:grid-cols-2">
          <ScenarioCard {...scenarios[0]} variant="card" />
          <ScenarioCard {...scenarios[6]} variant="card" />
          <ScenarioCard {...scenarios[8]} variant="card" />
          <ScenarioCard {...scenarios[9]} variant="card" />
        </div>
      </section>

      <hr className="my-12 border-gray-300 dark:border-gray-700" />

      {/* Ranked Card Variant */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-white">Card (Ranked)</h2>
        <div className="flex flex-col gap-8 md:grid md:grid-cols-2">
          <ScenarioCard {...scenarios[0]} variant="card" rank={1} />
          <ScenarioCard {...scenarios[6]} variant="card" rank={2} />
          <ScenarioCard {...scenarios[8]} variant="card" rank={3} />
          <ScenarioCard {...scenarios[9]} variant="card" rank={4} />
        </div>
      </section>
    </div>
  );
}
