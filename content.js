const exampleThreads = [
  ["What Should Go in My Portfolio?", "I have work in graphic design, interaction design, and advertising. Which projects should lead my portfolio?", "Choose three projects that reveal different decisions: an interactive prototype, a visual system, and a project rooted in research. For each one, open with the problem, show a meaningful revision, and explain what you learned. Which project has the strongest before-and-after story?"],
  ["Machine Learning in Interactive Design", "I learned machine learning in Interactive Design. I want to use it in a project that still feels like design.", "Try one simple interaction where the model's uncertainty matters. Give people a way to correct it, then observe where they hesitate. Can you describe what the interaction gains from using machine learning?"],
  ["Designer or a Researcher?", "I enjoy interviewing people and making prototypes. I feel like I have to choose between being a designer and a researcher.", "Compare the work by activity. List the moments you enjoyed in your last interview and prototype. Try a one-week project that includes both, then notice which part you want to spend more time refining."],
  ["Reflections on Marketing Internship", "During my marketing internship I enjoyed understanding the audience more than producing the campaign assets.", "Write down one moment when audience evidence changed a decision. That example can help you explore roles in product research, strategy, or service design. What would you want to own in a similar project next time?"],
  ["Graduate School or a Full-Time Job?", "Should I apply to graduate programs or work full-time after graduation?", "What gap do you want the next two years to close? Compare one program and one role on mentorship, cost, and the work you would get to do. Talk to one current student and one recent hire before choosing."],
  ["Feeling Behind My Peers", "Everyone around me seems to know what they want and I’m still exploring.", "Name the specific milestone you feel behind on. Then choose a version you control this week, such as revising one case study or setting up one informational interview."],
  ["Careers Beyond Graphic Design", "What could I try beyond graphic design that would still use my visual skills?", "Explore interaction design, UX research, or creative technology. Take one project you know well and reframe it for each role. Which version makes you want to keep working?"],
  ["My Interest in Human-AI Interaction", "I’m curious about how people decide whether to trust an AI tool.", "Choose one moment of uncertainty in a tool you use. Identify what information you wanted at that moment, then prototype one way to provide it. Ask a few people to think aloud as they try it."],
  ["Is a PhD Right for Me?", "How do I figure out whether I would enjoy a PhD?", "Try working on a question whose answer you do not know for several weeks. Keep track of whether reading papers, narrowing the question, and revising your method energize you. Ask a doctoral student what a typical week looks like."],
  ["What Makes Me Lose Track of Time?", "I lost track of time while tuning the behavior of an interaction prototype.", "Write down what held your attention: the visual polish, the responsiveness, or seeing someone react. Look for that activity in two past projects, then find a role where you could practice it regularly."],
  ["My Goals for Next Semester", "I want to finish my portfolio and get clearer about possible career paths.", "Pick one deliverable and one exploration habit. For example, publish two complete case studies and hold two career conversations a month. Set a date to review what changed in your thinking."]
].map(([title, question, answer], i) => ({id: "example-" + i, title, messages: [{role:"user", text:question}, {role:"assistant", text:answer}]}));

const prompts = [
  [["Major","Popular"], "I’m majoring in [____], but I feel that [____]. I’m interested in [____], and I know I don’t enjoy [____]. How can I figure out whether this major is right for me?"],
  [["Class"], "Today, I learned about [____] in my [____] class. I found [____] particularly interesting because [____]. How might this relate to my future career?"],
  [["Job","Popular"], "I’m deciding between [____] and [____]. What matters most to me is [____], but I’m concerned about [____]. Can you help me think through my options?"],
  [["Major"], "The classes that have energized me most are [____]. What patterns might tell me which academic direction to explore next?"],
  [["Class"], "I got stuck on [____] during a class project. What can I learn from how I responded, and how could I try again?"],
  [["Job"], "I’m interested in [____]. What would a small project or informational interview help me find out about this role?"],
  [["Job","Popular"], "I want my portfolio to show [____]. Help me select projects that demonstrate this and find gaps worth addressing."],
  [["International"], "I’m considering studying or working in [____]. Help me compare the learning, work, language, and community trade-offs."],
  [["International"], "I’ve worked or studied across [____]. How can I show what I learned from navigating different cultures in my portfolio or interview?"],
  [["Popular"], "I keep coming back to [____]. Help me identify what draws me in and design an experiment for this week."]
];
const categories = ["All","Major","Class","Job","Popular","International","My History"];
const values = ["Personal interest","Financial stability","Creative freedom","Long-term growth","Work-life balance","Social impact","Location flexibility"];
const guideQuestions = [
  ["timing","When are you making your next decision?",["This month","This semester","Within a year","I’m just exploring"]],
  ["energy","What kind of work gives you energy?",["Making things","Understanding people","Analyzing ideas","Organizing projects","I’m still figuring it out"]],
  ["priority","What would help right now?",["Compare options","Find a small experiment","Plan my next step","Talk through a setback"]]
];
const sampleDates = "2026-12-12";
const exampleData = () => ({
  direction: {
    status:"exploring", goal:"Human–AI Interaction Designer",
    groups:{
      exploring:{interests:"- Interactive Design\n- Creative Technology\n- Artificial Intelligence\n- Human Behavior\n- Visual Storytelling",progress:"- Learned machine learning in Interactive Design\n- Created an interactive website\n- Completed a graphic design internship\n- Conducted interviews for a research project",next:"- Run a small usability study on an AI prototype\n- Talk to a creative technologist and a UX researcher\n- Reflect on which part of each project gives me energy"},
      focused:{interests:"- Interaction design for AI products\n- Prototyping model feedback and controls\n- Qualitative user research",progress:"- Built an interactive machine-learning prototype\n- Mapped points of uncertainty in an AI workflow\n- Collected feedback from three classmates",next:"- Publish a human–AI interaction case study\n- Interview two designers who work on AI products\n- Apply for interaction design internships"}
    }
  },
  portrait: {name:"Peggy",bio:"Boston University\nUndergraduate, Class of 2027, Senior\nGraphic Design | Advertising | Minor in Business",experience:"AI Product Management Internship\nSynthesized user feedback and helped prototype an AI reflection workflow.\n\nGraphic Design Internship\nDesigned campaign assets and refined layouts after stakeholder feedback.\n\nDesign Club\nHelped organize a portfolio feedback session and student showcase.",skills:"Graphic design · Interaction design · Figma\nUser interviews · Prototyping · Visual storytelling\nHTML/CSS · AI-assisted design"},
  journals: {
    "2026-12-12":{progress:"- Learned machine learning\n- Built on portfolio\n- Networked with design alumni",next:"- Work on the machine learning project\n- Stay connected with the alumni",notes:"- The alumnus works mainly in editorial design. I’m most interested in interaction design, and they suggested someone I could talk to."},
    "2026-12-10":{progress:"Finished the first pass of my interaction design case study.",next:"Ask a classmate to read and summarize the project."},
    "2026-12-16":{next:"Bring one specific research question to the portfolio review."}
  },
  events:[
    {id:"sample-class",date:"2026-12-12",start:"09:00",end:"12:00",title:"Interactive Design Class",notes:"Learned machine learning, start building project"},
    {id:"sample-network",date:"2026-12-12",start:"16:00",end:"17:30",title:"Networking",notes:"Talked to graphic design alumni, review portfolio"},
    {id:"sample-studio",date:"2026-12-10",start:"13:00",end:"14:00",title:"Portfolio Studio",notes:"Draft case study and collect process images."},
    {id:"sample-review",date:"2026-12-16",start:"10:00",end:"11:00",title:"Portfolio Review",notes:"Share interaction design case study."},
    {id:"sample-career",date:"2026-11-18",start:"11:00",end:"12:00",title:"Career Advising",notes:"List summer roles to explore."},
    {id:"sample-reflect",date:"2027-01-08",start:"15:00",end:"16:00",title:"Semester Reflection",notes:"Review projects and choose spring priorities."}
  ],
  guide:{major:"",job:"",scores:[50,97,69,93,65,50,50],timing:"This semester",energy:"Making things",priority:"Find a small experiment"},
  chats:[],used:[exampleThreads[0].messages[0].text]
});
const blankData = () => ({
  direction:{status:"exploring",goal:"",groups:{exploring:{},focused:{}}},
  portrait:{name:"",bio:"",experience:"",skills:""},
  journals:{},events:[],guide:{major:"",job:"",scores:[50,50,50,50,50,50,50],timing:"",energy:"",priority:""},chats:[],used:[]
});
