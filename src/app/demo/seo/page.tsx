import { SeoBoard } from "@/components/seo/seo-board";
import { PreviewNote } from "@/components/shell/preview-note";
import { SAMPLE_RUN } from "@/lib/seo/sample";

export default function DemoSeo() {
  return <><PreviewNote /><SeoBoard run={SAMPLE_RUN} /></>;
}
