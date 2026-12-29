import { Phrases } from './phrases'

const FAQ_ITEMS = [
  {
    question: 'どのサイトのレシピを保存できますか？',
    answer:
      'クックパッド、クラシル、DELISH KITCHEN などのレシピサイトです。ほかのサイトも、ページに材料の情報があれば読み取ります。',
  },
  {
    question: '料理動画も保存できますか？',
    answer:
      'YouTube の動画は、タイトルと画像が保存され、料理名で探せます。食材での検索は今のところ未対応です。Instagram と TikTok には対応していません。',
  },
  {
    question: '作り方も保存されますか？',
    answer: 'サイトのレシピで保存されるのは材料までです。作り方は元のページで見てください。',
  },
  {
    question: 'ほかの人に見られますか？',
    answer: '保存したレシピの一覧は、あなたにしか見えません。',
  },
  {
    question: 'なぜ無料なのですか？',
    answer: '個人が技術を身につけるために作っているアプリだからです。営利目的ではありません。',
  },
  {
    question: '宣伝の通知は来ますか？',
    answer: '宣伝やお知らせは送りません。あなたが送ったメッセージへの返信だけが届きます。',
  },
]

export function FAQSection() {
  return (
    <section className="bg-white px-5 py-14 md:py-24">
      <div className="mx-auto max-w-[1080px]">
        <h2 className="text-[clamp(28px,3.6vw,42px)] leading-[1.3] font-extrabold">
          <Phrases parts={['始める前に', '気になること']} />
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
          {FAQ_ITEMS.map(({ question, answer }) => (
            <div key={question} className="rounded-2xl bg-lp-cream p-5 md:p-6">
              <h3 className="mb-2 text-lg leading-[1.3] font-extrabold">{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
