import { emptyContent, sectionFactories } from '@/lib/utilities/resume'
import type { ResumeContent } from '@/types/resume'

export function sampleContent(): ResumeContent {
  const c = emptyContent()
  c.personal = {
    fullName: 'Jane Doe', title: 'Frontend Developer', email: 'jane@example.com', phone: '+62 812 3456 7890',
    location: 'Jakarta, Indonesia', linkedin: 'https://linkedin.com/in/janedoe', github: 'https://github.com/janedoe',
    portfolio: '', website: '',
  }
  c.summary =
    'Frontend developer with 5 years of experience building accessible React and TypeScript applications. ' +
    'Focused on performance, testing and developer experience, with a track record of shipping features that improve conversion.'
  c.experience = [
    {
      ...sectionFactories.experience(), id: 'exp-1', title: 'Senior Frontend Developer', company: 'Acme Corp',
      location: 'Jakarta', startDate: '2021-01', endDate: '', current: true,
      responsibilities: '- Built a hiring platform used by 12 teams\n- Led migration to TypeScript',
      achievements: '- Reduced page load time by 35%\n- Increased test coverage from 40% to 85%',
    },
    {
      ...sectionFactories.experience(), id: 'exp-2', title: 'Web Developer', company: 'Startup Inc',
      location: 'Bandung', startDate: '2018-06', endDate: '2020-12', current: false,
      responsibilities: '- Designed REST APIs with Node.js\n- Delivered 20 landing pages',
      achievements: '- Cut deployment time by 50%',
    },
  ]
  c.education = [
    {
      ...sectionFactories.education(), id: 'edu-1', institution: 'Universitas Indonesia', degree: 'B.Sc.',
      field: 'Computer Science', startDate: '2014-08', endDate: '2018-06', gpa: '3.7', description: '',
    },
  ]
  c.skills = ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker'].map((name, i) => ({
    ...sectionFactories.skill(), id: `s${i}`, name, category: i < 2 ? 'Frontend' : 'Backend',
  }))
  c.projects = [
    { ...sectionFactories.project(), id: 'p1', name: 'CVForge', description: '- Resume builder with ATS checks', technologies: 'React, Supabase' },
  ]
  return c
}
