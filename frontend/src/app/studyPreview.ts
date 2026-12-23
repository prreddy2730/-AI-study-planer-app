interface ComplexityTier {
  level: number;
  label: string;
  badge: string;
  focusTitle: string;
  chapter: string;
  whyRationale: string;
  learningObjective: string;
  evidenceRequirement: string;
  tutorPrompt: string;
  slotTopics: {
    core60: string;
    applied45: string;
    review30: string;
    quick15: string;
    short45: string;
  };
}

interface SubjectSimulation {
  id: string;
  subject: string;
  shortCode: string;
  examInDays: number;
  defaultComplexity: number;
  defaultWindow: StudyWindowOption;
  tiers: Record<number, ComplexityTier>;
}

export const SIMULATION_SUBJECTS: SubjectSimulation[] = [
  {
    id: 'cs-networks',
    subject: 'Computer Networks',
    shortCode: 'CS401',
    examInDays: 14,
    defaultComplexity: 4,
    defaultWindow: '1h 45m',
    tiers: {
      1: {
        level: 1,
        label: 'Foundational',
        badge: 'Level 1 · Foundational',
        focusTitle: 'OSI 7-Layer Stack & Protocol Header Encapsulation',
        chapter: 'Unit 1: Network Architectures & Layering Models',
        whyRationale: 'Encapsulation connects each network layer to the data it passes on.',
        learningObjective:
          'Understand PDU transformations (Bits -> Frames -> Packets -> Segments) and layer boundaries.',
        evidenceRequirement:
          'Submit handwritten diagram detailing data encapsulation across all 7 OSI layers with header bytes.',
        tutorPrompt:
          'Explain how OSI data encapsulation compares with the 4-layer TCP/IP model with concrete header examples.',
        slotTopics: {
          core60: 'OSI 7-Layer Model & PDU Encapsulation Walkthrough',
          applied45: 'Layer Interaction Diagnostics & Header Parsing Exercise',
          review30: 'Physical vs Data Link Layer Framing Mechanics',
          quick15: 'OSI Protocol Mappings Speed Flash Recall',
          short45: 'OSI vs TCP/IP Layer Mapping Deep Dive',
        },
      },
      2: {
        level: 2,
        label: 'Applied',
        badge: 'Level 2 · Applied',
        focusTitle: 'IPv4 Addressing, Subnetting & CIDR Aggregation',
        chapter: 'Unit 2: Network Layer Addressing & Subnet Design',
        whyRationale: 'Subnetting practice helps you choose a prefix and check usable addresses.',
        learningObjective:
          'Calculate variable length subnet masks (VLSM), usable host ranges, and supernetting routes.',
        evidenceRequirement:
          'Submit calculation sheet demonstrating step-by-step CIDR deconstruction for 5 subnet requirements.',
        tutorPrompt:
          'Walk me through allocating a /24 block into 3 subnets of 60, 30, and 14 usable hosts using VLSM.',
        slotTopics: {
          core60: 'CIDR Prefix Allocation & Host Range Calculations',
          applied45: 'Subnetting Drills: /24 to /29 Subnet Deconstruction',
          review30: 'Default Gateway & Broadcast IP Calculations',
          quick15: 'Subnet Mask Binary-to-Decimal Speed Quiz',
          short45: 'Subnetting Practical Drills & CIDR Range Calculation',
        },
      },
      3: {
        level: 3,
        label: 'Intermediate',
        badge: 'Level 3 · Intermediate',
        focusTitle: 'Routing Protocols: OSPF Link-State vs RIP Distance Vector',
        chapter: 'Unit 3: Routing Algorithms & Interior Gateway Protocols',
        whyRationale: 'Comparing the two routing methods makes it easier to explain convergence.',
        learningObjective:
          'Master link-state advertisement (LSA) flooding, SPF calculation, and Bellman-Ford count-to-infinity problem.',
        evidenceRequirement:
          'Submit step-by-step Dijkstra SPF tree generation table for a 6-node weighted network topology.',
        tutorPrompt:
          'Compare how OSPF prevents routing loops versus RIP split-horizon and poison reverse mechanisms.',
        slotTopics: {
          core60: 'Link State Advertisements (LSA) & Dijkstra SPF Tree Generation',
          applied45: 'Distance Vector Count-to-Infinity & Split Horizon Proofs',
          review30: 'OSPF Area Hierarchy & Router Types (ABR / ASBR)',
          quick15: 'Metric Calculation & Cost Matrix Quick Check',
          short45: 'OSPF SPF Tree Construction & Convergence Analysis',
        },
      },
      4: {
        level: 4,
        label: 'Advanced',
        badge: 'Level 4 · Advanced',
        focusTitle: 'TCP Congestion Control: AIMD, Slow Start & Fast Recovery',
        chapter: 'Unit 4: Transport Layer Reliability & Flow Control',
        whyRationale: 'Tracing the window size shows how TCP reacts to packet loss.',
        learningObjective:
          'Model congestion window (cwnd) progression, ssthresh adjustments, and TCP Tahoe vs Reno differences.',
        evidenceRequirement:
          'Submit drawn cwnd vs RTT graph illustrating Slow Start, Congestion Avoidance, 3-Dup-ACKs, and Timeout recovery.',
        tutorPrompt:
          'Explain why AIMD satisfies efficiency and fairness criteria on shared network links with phase plot proof.',
        slotTopics: {
          core60: 'TCP 3-Way Handshake & Sequence/ACK Number Mechanics',
          applied45: 'Slow Start, AIMD & Fast Retransmit / Fast Recovery State Machine',
          review30: 'TCP Window Sizing & Bufferbloat Analysis',
          quick15: 'TCP Flags & State Transition Diagrams Recall',
          short45: 'TCP Tahoe vs Reno Congestion Window Analysis',
        },
      },
      5: {
        level: 5,
        label: 'Mastery',
        badge: 'Level 5 · Complex Mastery',
        focusTitle: 'BGP Path Vector Routing, Autonomous Systems & DDoS Defense',
        chapter: 'Unit 5: Exterior Gateway Protocols & High-Scale Resilience',
        whyRationale: 'Following a route across networks helps explain how BGP chooses a path.',
        learningObjective:
          'Synthesize BGP route selection order (LOCAL_PREF, AS_PATH, MED) and SYN flood mitigation protocols.',
        evidenceRequirement:
          'Submit BGP path selection decision matrix for multi-homed AS topology under peering policy constraints.',
        tutorPrompt:
          'How does BGP prevent routing loops across autonomous systems, and how do SYN cookies defend against SYN floods?',
        slotTopics: {
          core60: 'BGP Path Vector Logic & Attribute Selection Hierarchy',
          applied45: 'SYN Flood Defense: SYN Cookies, Rate Limiting & QUIC Handshake',
          review30: 'Border Gateway Protocol Loop Prevention Mechanics',
          quick15: 'BGP Path Attribute Precedence Order Recall',
          short45: 'Inter-AS Peering Policies & BGP Anomaly Detection',
        },
      },
    },
  },
  {
    id: 'dsa',
    subject: 'Data Structures & Algorithms',
    shortCode: 'CS301',
    examInDays: 21,
    defaultComplexity: 4,
    defaultWindow: '2h',
    tiers: {
      1: {
        level: 1,
        label: 'Foundational',
        badge: 'Level 1 · Foundational',
        focusTitle: 'Asymptotic Big-O Analysis & Linear Linked Structures',
        chapter: 'Module 1: Complexity Theory & Fundamental Collections',
        whyRationale: 'Understanding how time and space grow helps you compare algorithms.',
        learningObjective:
          'Apply Master Theorem to divide-and-conquer recurrences and implement two-pointer cycle detection.',
        evidenceRequirement:
          'Submit induction proof of Master Theorem Case 2 and pointer cycle code dry-run trace.',
        tutorPrompt: 'How do we derive the closed form asymptotic complexity of T(n) = 2T(n/2) + O(n log n)?',
        slotTopics: {
          core60: 'Time & Space Complexity Proofs with Master Theorem',
          applied45: 'Doubly Linked List Node Manipulation & Cycle Detection',
          review30: 'Array Amortized Time Complexity Analysis',
          quick15: 'Big-O Common Function Ordering Speed Drill',
          short45: "Pointer Traversal & Floyd's Tortoise-Hare Cycle Detection",
        },
      },
      2: {
        level: 2,
        label: 'Applied',
        badge: 'Level 2 · Applied',
        focusTitle: 'Two Pointers, Sliding Window & Modified Binary Search',
        chapter: 'Module 2: Search Space Reduction & Window Optimization',
        whyRationale: 'Tracing a small input by hand makes boundary cases easier to spot.',
        learningObjective:
          'Master variable-length sliding window boundaries and binary search invariant formulation.',
        evidenceRequirement:
          'Submit dry run trace table for Longest Substring Without Repeating Characters with frequency array.',
        tutorPrompt:
          'Explain how to maintain left and right pointers in sliding window algorithms while keeping O(N) time complexity.',
        slotTopics: {
          core60: 'Dynamic Sliding Window with Frequency Hashmaps',
          applied45: 'Binary Search for Lower/Upper Bounds & Peak Finding',
          review30: 'Two-Pointer In-Place Array Transformations',
          quick15: 'Midpoint Overflow Prevention & Index Invariants Recall',
          short45: 'Variable-Length Sliding Window Maximum Substring Drills',
        },
      },
      3: {
        level: 3,
        label: 'Intermediate',
        badge: 'Level 3 · Intermediate',
        focusTitle: 'Balanced AVL Tree Rotations & Lowest Common Ancestor',
        chapter: 'Module 3: Non-Linear Hierarchical Structures & BST Balancing',
        whyRationale: 'A rotation can change the height of a tree without changing its sorted order.',
        learningObjective:
          'Execute single (LL, RR) and double (LR, RL) rotations maintaining height invariants.',
        evidenceRequirement:
          'Submit step-by-step diagram of AVL tree insertion and double rotation rebalancing.',
        tutorPrompt:
          'Walk through an RL rotation in an AVL tree step-by-step and prove that the BST property is preserved.',
        slotTopics: {
          core60: 'AVL Tree Height Invariants & LL/RR/LR/RL Rotations',
          applied45: 'Lowest Common Ancestor in Binary Trees via Post-Order DFS',
          review30: 'Binary Search Tree Deletion Cases & Successor Finding',
          quick15: 'Tree Reconstruction Invariant Quick Checks',
          short45: 'AVL Tree Balancing & Rotation Proofs',
        },
      },
      4: {
        level: 4,
        label: 'Advanced',
        badge: 'Level 4 · Advanced',
        focusTitle: 'Graph Algorithms: Dijkstra Shortest Paths & Topological Sort',
        chapter: 'Module 4: Graph Theory, Shortest Paths & DAGs',
        whyRationale: 'Working through a graph by hand helps you choose the right algorithm.',
        learningObjective:
          'Implement priority-queue Dijkstra with relaxation proofs and cycle detection in directed graphs.',
        evidenceRequirement:
          'Submit distance table and priority queue state snapshot for a 7-vertex directed weighted graph.',
        tutorPrompt:
          'Why does Dijkstra fail with negative edge weights, and how does Bellman-Ford handle negative cycles?',
        slotTopics: {
          core60: 'Dijkstra with Min-Heap Priority Queue & Relaxation Proofs',
          applied45: 'Bellman-Ford Negative Cycle Detection & DAG Topological Sorting',
          review30: 'Disjoint Set Union (DSU) with Path Compression for Kruskal MST',
          quick15: 'Graph Complexity & Adjacency Representation Recall',
          short45: 'Dijkstra Priority Queue Trace on Weighted Graph',
        },
      },
      5: {
        level: 5,
        label: 'Mastery',
        badge: 'Level 5 · Complex Mastery',
        focusTitle: 'Dynamic Programming on Trees, DAGs & Bitmask DP',
        chapter: 'Module 5: Advanced Optimization & State Space Compression',
        whyRationale: 'Defining the state and recurrence is the key step in dynamic programming.',
        learningObjective:
          'Formulate recurrence relations on subtree roots and compress state spaces using bit manipulations.',
        evidenceRequirement:
          'Submit formal recurrence formulation and DAG topological evaluation order for tree diameter.',
        tutorPrompt:
          'Derive the state transition equations for tree diameter DP and explain the post-order traversal dependency.',
        slotTopics: {
          core60: 'Tree DP: State Transitions on Subtree Roots & Diameter Calculation',
          applied45: 'Bitmask DP: Exponential State Compression for TSP Subproblems',
          review30: 'Space Complexity Reduction from O(N^2) to O(N) in DP Grids',
          quick15: 'Bitwise Operations & Submask Enumeration Formulas',
          short45: 'Tree DP Rerooting Technique & Subtree Optimization',
        },
      },
    },
  },
  {
    id: 'dbms',
    subject: 'Database Systems & SQL',
    shortCode: 'CS303',
    examInDays: 9,
    defaultComplexity: 3,
    defaultWindow: '1h 30m',
    tiers: {
      1: {
        level: 1,
        label: 'Foundational',
        badge: 'Level 1 · Foundational',
        focusTitle: 'Relational Model, Relational Algebra & ER Modeling',
        chapter: 'Chapter 1: Conceptual Modeling & Relational Fundamentals',
        whyRationale: 'A clear data model makes relationships and keys easier to identify.',
        learningObjective:
          'Convert ER entities and cardinalities into normalized relational schemas and write relational algebra.',
        evidenceRequirement:
          'Submit relational algebra expressions and equivalent SQL queries for 3 relational operations.',
        tutorPrompt:
          'Show how relational division is represented using projection, Cartesian product, and set difference.',
        slotTopics: {
          core60: 'Relational Algebra Formalisms: Select, Project, Join, Set Difference',
          applied45: 'ER Diagram Cardinality Constraints & Schema Normalization Baseline',
          review30: 'Integrity Constraints (Referential, Domain, Entity)',
          quick15: 'Relational Algebra Notation Speed Matching',
          short45: 'ER Diagram Conversion to 3NF Relational Schemas',
        },
      },
      2: {
        level: 2,
        label: 'Applied',
        badge: 'Level 2 · Applied',
        focusTitle: 'Advanced SQL: Window Functions, CTEs & Correlated Subqueries',
        chapter: 'Chapter 2: Advanced Relational Querying & Analytics',
        whyRationale: 'Writing queries against small tables helps you catch missing or duplicate rows.',
        learningObjective:
          'Construct complex analytical queries with RANK, DENSE_RANK, PARTITION BY, and recursive CTEs.',
        evidenceRequirement:
          'Submit SQL script solving 4 advanced analytical queries with correlated subquery transformations.',
        tutorPrompt:
          'Explain the difference between ROW_NUMBER(), RANK(), and DENSE_RANK() with duplicate score ties.',
        slotTopics: {
          core60: 'Analytical Window Functions (RANK, DENSE_RANK, LEAD/LAG, PARTITION BY)',
          applied45: 'Recursive CTEs for Hierarchical Data & Correlated Subqueries',
          review30: 'GROUP BY vs WINDOW Execution Pipeline Order',
          quick15: 'NULL Handling & JOIN Type Behavioral Drill',
          short45: 'Complex SQL Query Construction with Windowing & Aggregation',
        },
      },
      3: {
        level: 3,
        label: 'Intermediate',
        badge: 'Level 3 · Intermediate',
        focusTitle: 'Normalization Theory: 1NF to BCNF & Dependency Preservation',
        chapter: 'Chapter 3: Schema Design, Functional Dependencies & Normal Forms',
        whyRationale: 'Normal forms help prevent inconsistent updates and repeated data.',
        learningObjective:
          'Compute functional dependency closures, derive canonical covers, and verify lossless BCNF decomposition.',
        evidenceRequirement:
          'Submit step-by-step mathematical closure proof and canonical cover derivation for a given schema.',
        tutorPrompt:
          'Given a schema with functional dependencies, explain why 3NF guarantees dependency preservation but BCNF may not.',
        slotTopics: {
          core60: 'Attribute Closure Calculation & Minimal (Canonical) Cover Derivation',
          applied45: '3NF Synthesis Algorithm vs BCNF Lossless Decomposition',
          review30: 'Dependency Preservation Verification via Relational Projections',
          quick15: 'Normal Form Definition Invariant Checks',
          short45: 'Canonical Cover & Normal Form Classification Problems',
        },
      },
      4: {
        level: 4,
        label: 'Advanced',
        badge: 'Level 4 · Advanced',
        focusTitle: 'B+ Tree Indexing, Fanout Math & Cost-Based Query Plans',
        chapter: 'Chapter 4: Storage Engines, Index Structures & Query Processing',
        whyRationale: 'Indexes explain why the same query can have very different costs.',
        learningObjective:
          'Calculate B+ tree order, height, node splits, and evaluate index scan vs table scan cost models.',
        evidenceRequirement:
          'Submit drawn B+ tree following consecutive key insertions and node split operations with pointer tracing.',
        tutorPrompt:
          'Why do relational databases choose B+ trees over B-trees or hash indexes for range queries?',
        slotTopics: {
          core60: 'B+ Tree Node Capacity, Root Splitting & Depth Calculation',
          applied45: 'Query Execution Plans: Index Scan vs Seq Scan & Hash vs Merge Joins',
          review30: 'Composite Index Column Ordering (Leftmost Prefix Rule)',
          quick15: 'Disk I/O Cost Model Formulas Quick Recall',
          short45: 'B+ Tree Insertion & Index Range Scan Cost Modeling',
        },
      },
      5: {
        level: 5,
        label: 'Mastery',
        badge: 'Level 5 · Complex Mastery',
        focusTitle: 'Strict 2PL Concurrency Control & ARIES WAL Crash Recovery',
        chapter: 'Chapter 5: Transaction Management, Serializability & Recovery',
        whyRationale: 'Tracing transactions shows where concurrent updates can go wrong.',
        learningObjective:
          'Construct conflict serializability precedence graphs and trace ARIES Analysis, Redo, and Undo passes.',
        evidenceRequirement:
          'Submit precedence graph cycle detection proof and ARIES write-ahead log recovery replay trace.',
        tutorPrompt:
          'Explain how Strict 2PL prevents cascading rollbacks and how the ARIES redo pass repeats history.',
        slotTopics: {
          core60: 'Conflict Serializability Precedence Graphs & Deadlock Detection Wait-For Graphs',
          applied45: 'Strict 2PL Mechanics vs Timestamp Ordering & Phantom Read Prevention',
          review30: 'ARIES Recovery Algorithm: Analysis, Redo, and Undo Passes with WAL Logs',
          quick15: 'ACID Isolation Level Violations Identification Drill',
          short45: 'Precedence Graph Cycle Detection & 2PL Concurrency Analysis',
        },
      },
    },
  },
];

export type StudyWindowOption = '45m' | '1h' | '1h 30m' | '1h 45m' | '2h';
export const STUDY_WINDOWS: { id: StudyWindowOption; label: string; sessionCountText: string }[] = [
  { id: '45m', label: '45m', sessionCountText: '1 Focus Session' },
  { id: '1h', label: '1h', sessionCountText: '1 Deep Session' },
  { id: '1h 30m', label: '1h 30m', sessionCountText: '2 Sessions' },
  { id: '1h 45m', label: '1h 45m', sessionCountText: '2 Sessions' },
  { id: '2h', label: '2h', sessionCountText: '3 Sessions' },
];

interface GeneratedSlot {
  id: string;
  time: string;
  topic: string;
  duration: string;
  tag: string;
}

export function synthesizeSlots(tier: ComplexityTier, window: StudyWindowOption): GeneratedSlot[] {
  switch (window) {
    case '45m':
      return [
        {
          id: 'slot-1',
          time: '07:00 AM – 07:45 AM',
          topic: tier.slotTopics.short45,
          duration: '45 min',
          tag: 'Core Focus',
        },
      ];
    case '1h':
      return [
        {
          id: 'slot-1',
          time: '06:30 AM – 07:30 AM',
          topic: tier.slotTopics.core60,
          duration: '60 min',
          tag: 'Deep Focus',
        },
      ];
    case '1h 30m':
      return [
        {
          id: 'slot-1',
          time: '06:30 AM – 07:30 AM',
          topic: tier.slotTopics.core60,
          duration: '60 min',
          tag: 'Core Theory',
        },
        {
          id: 'slot-2',
          time: '06:00 PM – 06:30 PM',
          topic: tier.slotTopics.review30,
          duration: '30 min',
          tag: 'Targeted Practice',
        },
      ];
    case '1h 45m':
      return [
        {
          id: 'slot-1',
          time: '06:00 AM – 07:00 AM',
          topic: tier.slotTopics.core60,
          duration: '60 min',
          tag: 'Core Theory',
        },
        {
          id: 'slot-2',
          time: '05:30 PM – 06:15 PM',
          topic: tier.slotTopics.applied45,
          duration: '45 min',
          tag: 'Exam Synthesis',
        },
      ];
    case '2h':
    default:
      return [
        {
          id: 'slot-1',
          time: '06:00 AM – 07:00 AM',
          topic: tier.slotTopics.core60,
          duration: '60 min',
          tag: 'Deep Theory',
        },
        {
          id: 'slot-2',
          time: '05:15 PM – 06:00 PM',
          topic: tier.slotTopics.applied45,
          duration: '45 min',
          tag: 'Problem Solving',
        },
        {
          id: 'slot-3',
          time: '07:00 PM – 07:15 PM',
          topic: tier.slotTopics.quick15,
          duration: '15 min',
          tag: 'Recall Quiz',
        },
      ];
  }
}

export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '₹0',
    period: 'forever',
    tagline: 'Start your academic journey',
    cta: 'Get Started Free',
    ctaHref: '/login',
    isPopular: false,
    features: [
      { text: 'AI-powered timetable generation', included: true },
      { text: 'Up to 3 subjects & exams', included: true },
      { text: 'PDF material upload & analysis', included: true },
      { text: 'Basic AI tutor chat (10 queries/day)', included: true },
      { text: 'Evidence-based session verification', included: true },
      { text: 'Study streak tracking', included: true },
      { text: 'Unlimited subjects & exams', included: false },
      { text: 'Unlimited AI tutor queries', included: false },
      { text: 'Advanced performance analytics', included: false },
      { text: 'Study Together rooms', included: false },
      { text: 'Calendar .ics export', included: false },
    ],
  },
  {
    id: 'monthly',
    name: 'Monthly',
    price: '₹299',
    period: 'per month',
    tagline: 'Full power, no commitment',
    cta: 'Start Premium — ₹299/mo',
    ctaHref: '/subscription',
    isPopular: false,
    features: [
      { text: 'Everything in Free', included: true },
      { text: 'Unlimited subjects & exams', included: true },
      { text: 'Unlimited AI tutor queries', included: true },
      { text: 'Deep performance analytics & trends', included: true },
      { text: 'Study Together collaborative rooms', included: true },
      { text: 'Calendar .ics export (Google, Apple, Outlook)', included: true },
      { text: 'AI Revision Mode (MCQ quizzes + KaTeX formulas)', included: true },
      { text: 'Priority ranking & subject triage', included: true },
      { text: 'Focus Studio with ambient soundscapes', included: true },
      { text: 'Early access to new features', included: false },
    ],
  },
  {
    id: 'yearly',
    name: 'Yearly',
    price: '₹1,999',
    period: 'per year',
    tagline: 'Best value — save ₹1,589 vs monthly',
    cta: 'Start Yearly — ₹1,999/yr',
    ctaHref: '/subscription',
    isPopular: true,
    features: [
      { text: 'Everything in Monthly', included: true },
      { text: 'Unlimited subjects & exams', included: true },
      { text: 'Unlimited AI tutor queries', included: true },
      { text: 'Deep performance analytics & trends', included: true },
      { text: 'Study Together collaborative rooms', included: true },
      { text: 'Calendar .ics export (Google, Apple, Outlook)', included: true },
      { text: 'AI Revision Mode (MCQ quizzes + KaTeX formulas)', included: true },
      { text: 'Priority ranking & subject triage', included: true },
      { text: 'Focus Studio with ambient soundscapes', included: true },
      { text: 'Early access to new features', included: true },
    ],
  },
];
