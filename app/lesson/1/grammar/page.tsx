import { SiteShell } from '@/components/SiteShell';
import { GrammarStudy } from '@/components/GrammarStudy';
import { grammarPoints } from '@/seed/grammar';
import { GrammarHeader } from '@/components/GrammarHeader';
import { CurriculumNav } from '@/components/CurriculumNav';
import { CommunityButton, CommunityContextProvider } from '@/components/community/CommunityProvider';
export default function GrammarPage() {
  return <SiteShell><CommunityContextProvider context={{ lessonId: 1, section: 'grammar', skill: 'grammar', route: '/lesson/1/grammar' }}>
    <main><GrammarHeader/><CurriculumNav scope="l1" section="grammar" compact/>
      <GrammarStudy points={grammarPoints} returnTo="/lesson/1/grammar"/>
      <div className="shell"><CommunityButton label="Preguntar sobre gramática"/></div>
    </main>
  </CommunityContextProvider></SiteShell>;
}
