import type { ArticleImagePair, ArticleSection } from '@/types/detail';
import { getCdnAssetUrl } from '@/utils/cdn';

function buildBody(intro: string, title: string): string[] {
  return [
    intro,
    `Through MY Bharat, this journey reflects how young people across India are turning commitment into measurable community impact. Volunteers collaborated with local organisations, educators, and peers to design programmes that respond to real needs on the ground.`,
    `The experience strengthened leadership, communication, and problem-solving skills while inspiring others in the neighbourhood to participate. Stories like "${title}" show how youth energy, when channelled through structured opportunities, can create lasting change in villages, towns, and cities alike.`,
  ];
}

export const DETAIL_BODY_COPY: Record<string, string[]> = {
  'story:creating-impact': buildBody(
    'Rahul Verma and fellow volunteers in Maharashtra began with a simple idea: channel youthful energy into structured community service that addresses local priorities. What started as weekend clean-up drives grew into a sustained movement engaging schools, panchayats, and neighbourhood groups.',
    'Creating Impact Through Community Service',
  ),
  'story:building-skills': buildBody(
    'Ananya Singh from Delhi discovered that classroom learning gains depth when paired with hands-on MY Bharat assignments. Field visits, mentorship sessions, and team projects helped her translate theory into practical skills valued by employers and community leaders.',
    'Building Skills Through Real Experiences',
  ),
  'story:youth-participation': buildBody(
    'Karan Malhotra witnessed how national campaigns become meaningful when youth take ownership at the district level. From awareness rallies to digital outreach, young participants in Tamil Nadu demonstrated that civic engagement can be both creative and inclusive.',
    'Youth Participation Across India',
  ),
  'podcast:my-journey': buildBody(
    'In this episode, youth voices share candid reflections on discovering opportunities through MY Bharat — from first-time volunteering to leading local initiatives. The conversation covers mentors, setbacks, and the moments that shaped their path forward.',
    'My Journey with MY Bharat',
  ),
  'podcast:ideas-to-impact': buildBody(
    'Young changemakers discuss how an idea scribbled in a notebook became a community programme serving hundreds. Guests explain prototyping, partnerships, and the patience required to move from inspiration to implementation.',
    'From Ideas to Impact',
  ),
  'podcast:skills-for-tomorrow': buildBody(
    'This episode explores skills that tomorrow\'s workforce demands — collaboration, digital fluency, and adaptive learning — and how MY Bharat platforms help youth build them through real assignments rather than simulations alone.',
    'Skills for Tomorrow',
  ),
  'change:collective-action': buildBody(
    'Arjun Rao and a coalition of young cyclists in Hyderabad mobilised peers for neighbourhood improvement projects — from awareness rides to resource collection drives — proving that collective action multiifies individual effort.',
    'Creating Change Through Collective Action',
  ),
  'change:skills-beyond-classrooms': buildBody(
    'Neha Kapoor\'s experience in Chennai shows how experiential assignments complement formal education. Practical exposure through MY Bharat helped her discover strengths she never measured in exams alone.',
    'Building Skills Beyond Classrooms',
  ),
  'change:learning-leading': buildBody(
    'In Hyderabad, youth volunteers paired learning with leadership by mentoring juniors while executing community projects. The model created a pipeline of confident young leaders ready to take on larger challenges.',
    'Learning Today, Leading Tomorrow',
  ),
};

export function getDetailBody(type: string, id: string, fallbackDescription: string, title: string): string[] {
  const key = `${type}:${id}`;
  return DETAIL_BODY_COPY[key] ?? buildBody(fallbackDescription, title);
}

type ChangeArticleExtras = {
  tags: string[];
  readTime: string;
  views: string;
  summaryTitle: string;
  introParagraphs: string[];
  sections: ArticleSection[];
  inlineImagePairs: ArticleImagePair[];
};

export const CHANGE_ARTICLE_EXTRAS: Record<string, ChangeArticleExtras> = {
  'collective-action': {
    tags: ['Volunteering', 'Community Outreach', 'Fundraising Events'],
    readTime: '16 Mins. to read',
    views: '12.4K Views',
    summaryTitle: 'Every Journey Begins with a Simple Step',
    introParagraphs: [
      'Every journey of change begins with a simple step. Through MY Bharat, thousands of young individuals across the country are discovering opportunities to contribute towards society while developing valuable skills and experiences.',
      'This story highlights how active youth participation, dedication, and community-driven efforts can create a positive difference. By becoming a part of MY Bharat initiatives, young volunteers are not only supporting communities but also building confidence, leadership abilities, and a sense of responsibility towards nation-building.',
    ],
    sections: [
      {
        id: 'beginning-the-journey',
        title: 'Beginning the Journey with MY Bharat',
        paragraphs: [
          'Arjun started his journey with MY Bharat with the vision of exploring opportunities beyond academics and becoming actively involved in meaningful social initiatives. He wanted to use his skills and time to contribute towards activities that could create an impact at the community level.',
          'Through various volunteering programs, he collaborated with other young changemakers, participated in awareness campaigns, and supported local development activities. These experiences helped him understand real challenges, interact with diverse communities, and become a more responsible contributor to society.',
        ],
      },
      {
        id: 'learning-through-challenges',
        title: 'Learning Through Challenges',
        paragraphs: [
          'The journey came with several new experiences and challenges. Working closely with communities required patience, communication, teamwork, and a deeper understanding of people’s needs. Every activity became an opportunity to learn something new and improve personally.',
          'From managing responsibilities to coordinating with teams, the experience helped develop important skills such as leadership, problem-solving, decision-making, and collaboration. These learnings became valuable steps towards personal growth and future opportunities.',
        ],
      },
      {
        id: 'creating-lasting-impact',
        title: 'Creating Lasting Impact',
        paragraphs: [
          'As Arjun continued his engagement with MY Bharat, he witnessed tangible changes in the communities he served. Awareness campaigns improved local participation, clean-up drives transformed neighbourhoods, and youth workshops inspired new leaders to emerge.',
          'These successes reinforced the power of collective action and the importance of sustained commitment. Arjun’s journey evolved from volunteering to becoming a catalyst for change, inspiring others to join and multiply the impact.',
        ],
      },
    ],
    inlineImagePairs: [
      {
        leftSrc: getCdnAssetUrl('journeys/written-1.jpg'),
        rightSrc: getCdnAssetUrl('journeys/written-2.jpg'),
        leftAlt: 'Youth volunteers in community action',
        rightAlt: 'Students participating in a green initiative',
      },
      {
        leftSrc: getCdnAssetUrl('creating-change/story-2.jpg'),
        rightSrc: getCdnAssetUrl('creating-change/story-3.jpg'),
        leftAlt: 'Volunteers building skills together',
        rightAlt: 'Youth leading community programmes',
      },
    ],
  },
  'skills-beyond-classrooms': {
    tags: ['Volunteering', 'Skill Development', 'Youth Leadership'],
    readTime: '14 Mins. to read',
    views: '9.8K Views',
    summaryTitle: 'Skills That Go Beyond the Classroom',
    introParagraphs: [
      'Real-world exposure often teaches lessons that classrooms alone cannot. Through MY Bharat, young volunteers discover how hands-on assignments build confidence, adaptability, and practical expertise.',
      'Neha’s story shows how structured community engagement helps youth translate academic learning into meaningful action while preparing for future careers and civic responsibility.',
    ],
    sections: [
      {
        id: 'discovering-strengths',
        title: 'Discovering Strengths Through Action',
        paragraphs: [
          'Neha began volunteering to explore career interests beyond textbooks. Field assignments introduced her to teamwork, planning, and on-ground problem solving in Chennai neighbourhoods.',
          'Each project revealed new strengths — communication, empathy, and the ability to coordinate diverse groups toward a shared goal.',
        ],
      },
      {
        id: 'building-confidence',
        title: 'Building Confidence Step by Step',
        paragraphs: [
          'With mentor support and peer collaboration, Neha took on larger responsibilities in awareness drives and skill workshops for younger students.',
          'The experience transformed hesitation into leadership, proving that practical exposure accelerates personal growth.',
        ],
      },
    ],
    inlineImagePairs: [
      {
        leftSrc: getCdnAssetUrl('creating-change/story-2.jpg'),
        rightSrc: getCdnAssetUrl('journeys/written-3.jpg'),
        leftAlt: 'Youth developing skills in the field',
        rightAlt: 'Volunteers collaborating on a project',
      },
    ],
  },
  'learning-leading': {
    tags: ['Volunteering', 'Mentorship', 'Community Leadership'],
    readTime: '15 Mins. to read',
    views: '11.1K Views',
    summaryTitle: 'Learning Today, Leading Tomorrow',
    introParagraphs: [
      'Leadership grows when young people learn by doing — and by guiding others along the way. MY Bharat creates spaces where volunteers mentor peers while delivering community programmes.',
      'This story follows youth in Hyderabad who paired learning with leadership, building a pipeline of confident changemakers ready for bigger challenges.',
    ],
    sections: [
      {
        id: 'mentoring-peers',
        title: 'Mentoring the Next Generation',
        paragraphs: [
          'Volunteers paired senior participants with newcomers, creating a support system that made complex projects approachable for first-time contributors.',
          'Mentorship sessions covered planning, outreach, and reflection — helping juniors build skills while seniors refined their leadership style.',
        ],
      },
      {
        id: 'scaling-impact',
        title: 'Scaling Community Impact',
        paragraphs: [
          'As projects expanded across neighbourhoods, the team documented learnings and shared playbooks with other MY Bharat groups in the region.',
          'The model demonstrated how structured youth participation can multiply impact when learning and leadership develop together.',
        ],
      },
    ],
    inlineImagePairs: [
      {
        leftSrc: getCdnAssetUrl('creating-change/story-3.jpg'),
        rightSrc: getCdnAssetUrl('journeys/written-4.jpg'),
        leftAlt: 'Youth mentors guiding a team',
        rightAlt: 'Community programme in progress',
      },
    ],
  },
};

export function getChangeArticleExtras(id: string): ChangeArticleExtras | null {
  return CHANGE_ARTICLE_EXTRAS[id] ?? null;
}
