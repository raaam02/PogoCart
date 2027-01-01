import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAGES } from "@/content/pages";

type Props = { params: Promise<{ slug: string }> };
const find = async ({ params }: Props) => {
  const { slug } = await params;
  return PAGES.find((page) => page.slug === slug) ?? notFound();
};

export const generateMetadata = async (props: Props): Promise<Metadata> => ({ title: (await find(props)).title });

export default async function ContentPage(props: Props) {
  const page = await find(props);
  return (
    <article className="wrap max-w-3xl pt-14">
      <h1 className="text-5xl font-extrabold">{page.title}</h1>
      {page.sections.map(({ heading, body }) => (
        <section key={heading} className="mt-10">
          <h2 className="text-2xl font-bold">{heading}</h2>
          <p className="mt-2 text-lg leading-relaxed">{body}</p>
        </section>
      ))}
    </article>
  );
}
