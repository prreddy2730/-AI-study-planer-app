import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Home from '@/app/page';

describe('Landing Page — Interactive Study Plan Simulator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders simulator header with honest simulation naming', () => {
    render(<Home />);
    
    expect(screen.getByText(/Interactive preview/i)).toBeInTheDocument();
    expect(screen.getByText(/This example uses sample topics/i)).toBeInTheDocument();
  });

  test('displays default Computer Networks preset and metadata correctly', () => {
    render(<Home />);
    
    // Check subject chips
    expect(screen.getByRole('radio', { name: /Computer Networks/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Data Structures & Algorithms/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Database Systems & SQL/i })).toBeInTheDocument();

    // Default Computer Networks is 14 days
    expect(screen.getByText(/In 14 days/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Level 4 · Advanced/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/TCP Congestion Control: AIMD, Slow Start & Fast Recovery/i)).toBeInTheDocument();
  });

  test('switches subject to Data Structures & Algorithms with updated countdown and focus topic', () => {
    render(<Home />);
    
    const dsaButton = screen.getByRole('radio', { name: /Data Structures & Algorithms/i });
    fireEvent.click(dsaButton);

    expect(screen.getByText(/In 21 days/i)).toBeInTheDocument();
    expect(screen.getByText(/Graph Algorithms: Dijkstra Shortest Paths & Topological Sort/i)).toBeInTheDocument();
    expect(screen.getByText(/Module 4: Graph Theory, Shortest Paths & DAGs/i)).toBeInTheDocument();
  });

  test('switches subject to Database Systems & SQL with updated countdown and focus topic', () => {
    render(<Home />);
    
    const dbmsButton = screen.getByRole('radio', { name: /Database Systems & SQL/i });
    fireEvent.click(dbmsButton);

    expect(screen.getByText(/In 9 days/i)).toBeInTheDocument();
    expect(screen.getByText(/Normalization Theory: 1NF to BCNF & Dependency Preservation/i)).toBeInTheDocument();
    expect(screen.getByText(/Chapter 3: Schema Design, Functional Dependencies & Normal Forms/i)).toBeInTheDocument();
  });

  test('switches daily study windows and adjusts slot count and durations', () => {
    render(<Home />);
    
    // 45m window -> 1 slot
    const win45m = screen.getByRole('radio', { name: '45m' });
    fireEvent.click(win45m);
    let slots = screen.getAllByRole('button', { name: /Slot/i });
    expect(slots).toHaveLength(1);
    expect(screen.getByText(/45 min duration/i)).toBeInTheDocument();

    // 1h window -> 1 slot
    const win1h = screen.getByRole('radio', { name: '1h' });
    fireEvent.click(win1h);
    slots = screen.getAllByRole('button', { name: /Slot/i });
    expect(slots).toHaveLength(1);
    expect(screen.getByText(/60 min duration/i)).toBeInTheDocument();

    // 1h 30m window -> 2 slots
    const win1h30 = screen.getByRole('radio', { name: '1h 30m' });
    fireEvent.click(win1h30);
    slots = screen.getAllByRole('button', { name: /Slot/i });
    expect(slots).toHaveLength(2);

    // 2h window -> 3 slots
    const win2h = screen.getByRole('radio', { name: '2h' });
    fireEvent.click(win2h);
    slots = screen.getAllByRole('button', { name: /Slot/i });
    expect(slots).toHaveLength(3);
    expect(screen.getByText(/Recall Quiz/i)).toBeInTheDocument();
  });

  test('updates complexity scale from Level 1 to Level 5 and changes focus topic and slots', () => {
    render(<Home />);
    
    // Click Level 1 (Foundational)
    const level1Btn = screen.getByRole('radio', { name: /1 Foundational/i });
    fireEvent.click(level1Btn);
    expect(screen.getByText(/OSI 7-Layer Stack & Protocol Header Encapsulation/i)).toBeInTheDocument();
    expect(screen.getByText(/Unit 1: Network Architectures & Layering Models/i)).toBeInTheDocument();

    // Click Level 2 (Applied)
    const level2Btn = screen.getByRole('radio', { name: /2 Applied/i });
    fireEvent.click(level2Btn);
    expect(screen.getByText(/IPv4 Addressing, Subnetting & CIDR Aggregation/i)).toBeInTheDocument();

    // Click Level 5 (Mastery)
    const level5Btn = screen.getByRole('radio', { name: /5 Mastery/i });
    fireEvent.click(level5Btn);
    expect(screen.getByText(/BGP Path Vector Routing, Autonomous Systems & DDoS Defense/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Level 5 · Complex Mastery/i).length).toBeGreaterThanOrEqual(1);
  });

  test('clicking a slot block updates the inspection drawer with rationale and evidence', () => {
    render(<Home />);
    
    // Switch to 2h to have 3 slots
    fireEvent.click(screen.getByRole('radio', { name: '2h' }));
    const slots = screen.getAllByRole('button', { name: /Slot/i });
    
    // Click slot 2 (Applied / Problem Solving)
    fireEvent.click(slots[1]);
    expect(slots[1]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByText(/How to study this session/i));
    expect(screen.getByText(/Problem Solving · 45 min duration/i)).toBeVisible();
    expect(screen.getByText(/How to study this session/i)).toBeInTheDocument();
    expect(screen.getByText(/Why this topic\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Check your work/i)).toBeInTheDocument();
    expect(screen.getByText(/Ask your tutor/i)).toBeInTheDocument();
  });

  test('resets the example after exploring a different course and slot', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('radio', { name: /Data Structures/i }));
    fireEvent.click(screen.getAllByRole('button', {name: /Slot/i})[2]);
    fireEvent.click(screen.getByRole('button', { name: /Reset example/i }));
    expect(screen.getByRole('radio', { name: /Computer Networks/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: '1h 45m' })).toBeChecked();
    expect(screen.getByRole('button', { name: /Slot 1/i })).toHaveAttribute('aria-pressed', 'true');
  });

  test('retains all essential test and navigation anchors', () => {
    render(<Home />);
    
    const ctaLogin = document.getElementById('cta-login');
    const ctaDashboard = document.getElementById('cta-dashboard');
    const navSignin = document.getElementById('nav-signin');

    expect(ctaLogin).toHaveAttribute('href', '/login?mode=register');
    expect(ctaDashboard).toBeInTheDocument();
    expect(navSignin).toBeInTheDocument();

    const buildPlanCta = screen.getByRole('link', { name: /Build My Study Plan/i });
    expect(buildPlanCta).toBeInTheDocument();
    expect(buildPlanCta).toHaveAttribute('href', '/login?redirect=/timetable/generate');
  });
});
