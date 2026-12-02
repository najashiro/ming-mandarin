import { DialogueReadingAids } from '@/components/DialogueReadingAids';
import { DialogueChineseText } from '@/components/DialogueChineseText';
import { Hanzi } from '@/components/Hanzi';
import { SiteShell, LessonHeader } from '@/components/SiteShell';
import { DialogueVocabularyText } from '@/components/DialogueVocabularyText';
import { DialogueRoleplay } from '@/components/DialogueRoleplay';
import { sentences } from '@/seed/sentences';
import { SpeakButton } from '@/components/SpeakButton';
import { CommunityButton, CommunityContextProvider } from '@/components/community/CommunityProvider';
import { audioForMandarinText } from '@/lib/mandarin-audio';
export default function DialoguesPage(){return <SiteShell><CommunityContextProvider context={{lessonId:1,section:'dialogues',concept:'dialogue-1',skill:'communication',route:'/lesson/1/dialogues'}}><main><LessonHeader eyebrow="课文 · DIÁLOGOS" title="Habla desde el primer día" description="Primero observa el texto; luego responde libremente con múltiples soluciones válidas."/><div className="community-page-action shell"><CommunityButton label="Preguntar sobre el diálogo"/></div><DialogueReadingAids><section className="dialogue-text shell">{sentences.slice(0,12).map(sentence=><article id={sentence.id} key={sentence.id}><div><h2><DialogueChineseText text={sentence.hanzi} pinyin={sentence.pinyin}/></h2><p className="dialogue-pinyin"><DialogueVocabularyText text={sentence.hanzi} pinyin={sentence.pinyin} lesson={1} returnTo={`/lesson/1/dialogues#${sentence.id}`}/></p><span className="dialogue-spanish"><Hanzi>{sentence.translation}</Hanzi></span></div><SpeakButton text={sentence.hanzi} audioSrc={audioForMandarinText(sentence.hanzi)}/></article>)}</section></DialogueReadingAids><section className="shell"><DialogueRoleplay/></section></main></CommunityContextProvider></SiteShell>}
