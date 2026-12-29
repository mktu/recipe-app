import { Phrases } from './phrases'

const PROBLEMS = [
  {
    place: 'ブラウザのブックマーク',
    trouble: 'レシピのページも YouTube の料理動画も、ほかのブックマークに埋もれている',
  },
  {
    place: 'レシピアプリのお気に入り',
    trouble: 'アプリごとに分かれていて、どれに入れたか思い出せない',
  },
  {
    place: '手書きのレシピメモ',
    trouble: '買い物中に材料を確かめたくても、スマホからは探せない',
  },
]

export function ProblemSection() {
  return (
    <section className="bg-lp-brown px-5 py-14 text-white md:py-24">
      <div className="mx-auto max-w-[1080px]">
        <h2 className="text-[clamp(28px,3.6vw,42px)] leading-[1.3] font-extrabold">
          <Phrases parts={['保存はした。', 'でも、見つからない。']} />
        </h2>
        <ul className="my-9 grid gap-5 md:grid-cols-3">
          {PROBLEMS.map(({ place, trouble }) => (
            <li key={place} className="border-t-2 border-lp-yellow pt-3.5">
              <h3 className="text-xl font-extrabold">{place}</h3>
              <p>{trouble}</p>
            </li>
          ))}
        </ul>
        <p className="mt-14 text-[clamp(24px,3.2vw,38px)] leading-[1.4] font-extrabold text-lp-yellow md:mt-16">
          <Phrases parts={['RecipeHub なら、', 'どれも LINE の', 'トークひとつで', '探せます。']} />
        </p>
      </div>
    </section>
  )
}
