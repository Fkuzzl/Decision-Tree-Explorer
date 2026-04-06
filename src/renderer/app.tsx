import fs from "fs";
import path from "path";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

declare const d3: any;

type Branch = {
  answer: string;
  node: TreeNode;
};

type TreeNode = {
  id: string;
  question?: string;
  prediction?: string;
  entropy: number;
  gini: number;
  confidence?: string;
  children?: Branch[];
};

type QuestionIndexItem = {
  id: string;
  label: string;
};

type JumpPath = {
  nodeIds: string[];
  edgeIds: string[];
  answerTrail: string[];
  targetNode: TreeNode;
};

type ScenarioTemplate = {
  id: string;
  title: string;
  questions: string[];
  outcomes: string[];
};

type ScenarioCollection = {
  scenarios: ScenarioTemplate[];
};

type DecisionTree = {
  id: string;
  title: string;
  root: TreeNode;
};

const REQUIRED_LEVELS = 5;

const treeDataPath = path.join(__dirname, "../../src/data/treeData.json");
const treeCollection = JSON.parse(fs.readFileSync(treeDataPath, "utf-8")) as ScenarioCollection;

function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) % 100000;
  }
  return hash;
}

function depthEntropy(depth: number): number {
  return Number(Math.max(0.02, 1 - depth * 0.16).toFixed(2));
}

function depthGini(depth: number): number {
  return Number(Math.max(0.01, 0.5 - depth * 0.08).toFixed(2));
}

function confidenceFromDepth(depth: number): string {
  if (depth >= REQUIRED_LEVELS - 1) {
    return "High";
  }

  if (depth >= Math.floor((REQUIRED_LEVELS - 1) / 2)) {
    return "Medium";
  }

  return "Low";
}

function buildScenarioTree(template: ScenarioTemplate): DecisionTree {
  const q = template.questions.slice(0, 10);
  while (q.length < 10) {
    q.push(`Scenario question ${q.length + 1}`);
  }

  const outcomeAt = (key: string): string => {
    const index = hashString(`${template.id}:${key}`) % template.outcomes.length;
    return template.outcomes[index];
  };

  const leaf = (key: string, depth: number): TreeNode => ({
    id: `${template.id}_leaf_${key}`,
    prediction: outcomeAt(key),
    entropy: depthEntropy(depth),
    gini: depthGini(depth),
    confidence: confidenceFromDepth(depth)
  });

  const answerPairs = [
    ["Yes", "No"],
    ["High", "Low"],
    ["Plan", "Adapt"],
    ["Detail", "Speed"],
    ["Optimize", "Balance"]
  ];

  const node10: TreeNode = {
    id: `${template.id}_q10`,
    question: q[9],
    entropy: depthEntropy(4),
    gini: depthGini(4),
    children: [
      { answer: answerPairs[4][0], node: leaf("q10_a", 5) },
      { answer: answerPairs[4][1], node: leaf("q10_b", 5) }
    ]
  };

  const node9: TreeNode = {
    id: `${template.id}_q9`,
    question: q[8],
    entropy: depthEntropy(3),
    gini: depthGini(3),
    children: [
      { answer: answerPairs[3][0], node: leaf("q9_a", 4) },
      { answer: answerPairs[3][1], node: leaf("q9_b", 4) }
    ]
  };

  const node8: TreeNode = {
    id: `${template.id}_q8`,
    question: q[7],
    entropy: depthEntropy(3),
    gini: depthGini(3),
    children: [
      { answer: answerPairs[3][0], node: node10 },
      { answer: answerPairs[3][1], node: leaf("q8_b", 4) }
    ]
  };

  const node7: TreeNode = {
    id: `${template.id}_q7`,
    question: q[6],
    entropy: depthEntropy(2),
    gini: depthGini(2),
    children: [
      { answer: answerPairs[2][0], node: leaf("q7_a", 3) },
      { answer: answerPairs[2][1], node: leaf("q7_b", 3) }
    ]
  };

  const node6: TreeNode = {
    id: `${template.id}_q6`,
    question: q[5],
    entropy: depthEntropy(2),
    gini: depthGini(2),
    children: [
      { answer: answerPairs[2][0], node: leaf("q6_a", 3) },
      { answer: answerPairs[2][1], node: leaf("q6_b", 3) }
    ]
  };

  const node5: TreeNode = {
    id: `${template.id}_q5`,
    question: q[4],
    entropy: depthEntropy(2),
    gini: depthGini(2),
    children: [
      { answer: answerPairs[2][0], node: node9 },
      { answer: answerPairs[2][1], node: leaf("q5_b", 3) }
    ]
  };

  const node4: TreeNode = {
    id: `${template.id}_q4`,
    question: q[3],
    entropy: depthEntropy(2),
    gini: depthGini(2),
    children: [
      { answer: answerPairs[2][0], node: node8 },
      { answer: answerPairs[2][1], node: leaf("q4_b", 3) }
    ]
  };

  const node3: TreeNode = {
    id: `${template.id}_q3`,
    question: q[2],
    entropy: depthEntropy(1),
    gini: depthGini(1),
    children: [
      { answer: answerPairs[1][0], node: node6 },
      { answer: answerPairs[1][1], node: node7 }
    ]
  };

  const node2: TreeNode = {
    id: `${template.id}_q2`,
    question: q[1],
    entropy: depthEntropy(1),
    gini: depthGini(1),
    children: [
      { answer: answerPairs[1][0], node: node4 },
      { answer: answerPairs[1][1], node: node5 }
    ]
  };

  const root: TreeNode = {
    id: `${template.id}_q1`,
    question: q[0],
    entropy: depthEntropy(0),
    gini: depthGini(0),
    children: [
      { answer: answerPairs[0][0], node: node2 },
      { answer: answerPairs[0][1], node: node3 }
    ]
  };

  return {
    id: template.id,
    title: template.title,
    root
  };
}

function isLeaf(node: TreeNode): boolean {
  return !node.children || node.children.length === 0 || Boolean(node.prediction);
}

function flattenDepth(node: TreeNode, depth = 0): number {
  let maxDepth = depth;
  if (node.children) {
    for (const branch of node.children) {
      maxDepth = Math.max(maxDepth, flattenDepth(branch.node, depth + 1));
    }
  }
  return maxDepth;
}

function countQuestions(node: TreeNode): number {
  const own = node.question ? 1 : 0;
  if (!node.children) {
    return own;
  }

  return own + node.children.reduce((sum, branch) => sum + countQuestions(branch.node), 0);
}

function getTopQuestions(root: TreeNode, limit = 10): QuestionIndexItem[] {
  const queue: TreeNode[] = [root];
  const questions: QuestionIndexItem[] = [];

  while (queue.length > 0 && questions.length < limit) {
    const node = queue.shift();
    if (!node) {
      continue;
    }

    if (node.question) {
      questions.push({ id: node.id, label: node.question });
    }

    if (node.children) {
      for (const branch of node.children) {
        queue.push(branch.node);
      }
    }
  }

  return questions;
}

function findPathToNode(
  node: TreeNode,
  targetId: string,
  currentPathNodes: string[] = [node.id],
  currentPathEdges: string[] = [],
  currentAnswers: string[] = []
): JumpPath | null {
  if (node.id === targetId) {
    return {
      nodeIds: currentPathNodes,
      edgeIds: currentPathEdges,
      answerTrail: currentAnswers,
      targetNode: node
    };
  }

  if (!node.children) {
    return null;
  }

  for (const branch of node.children) {
    const edgeId = `${node.id}->${branch.node.id}`;
    const result = findPathToNode(
      branch.node,
      targetId,
      [...currentPathNodes, branch.node.id],
      [...currentPathEdges, edgeId],
      [...currentAnswers, branch.answer]
    );

    if (result) {
      return result;
    }
  }

  return null;
}

function findNodeById(node: TreeNode, nodeId: string): TreeNode | null {
  if (node.id === nodeId) {
    return node;
  }

  if (!node.children) {
    return null;
  }

  for (const branch of node.children) {
    const found = findNodeById(branch.node, nodeId);
    if (found) {
      return found;
    }
  }

  return null;
}

function buildPathLabels(root: TreeNode, nodeIds: string[]): string[] {
  return nodeIds.map((nodeId) => {
    const node = findNodeById(root, nodeId);
    if (!node) {
      return nodeId;
    }
    return node.question ?? node.prediction ?? node.id;
  });
}

function cloneAndPruneByDepth(node: TreeNode, depth: number, maxDepth: number): TreeNode {
  const copy: TreeNode = {
    id: node.id,
    question: node.question,
    prediction: node.prediction,
    entropy: node.entropy,
    gini: node.gini,
    confidence: node.confidence
  };

  if (node.children && depth < maxDepth) {
    copy.children = node.children.map((branch) => ({
      answer: branch.answer,
      node: cloneAndPruneByDepth(branch.node, depth + 1, maxDepth)
    }));
  }

  return copy;
}

function renderTreeMap(
  container: HTMLDivElement,
  rootNode: TreeNode,
  pathNodeIds: string[],
  pathEdges: string[],
  visibleDepth: number
): void {
  container.innerHTML = "";

  const width = Math.max(container.clientWidth - 20, 320);
  const height = Math.max(container.clientHeight - 20, 240);

  const svg = d3
    .select(container)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("viewBox", `0 0 ${width} ${height}`);

  const visibleRoot = cloneAndPruneByDepth(rootNode, 0, visibleDepth);
  const root = d3.hierarchy(visibleRoot, (data: TreeNode) => (data.children ? data.children.map((child) => child.node) : null));

  const treeLayout: any = d3.tree().size([Math.max(220, width - 80), Math.max(180, height - 110)]);
  treeLayout(root as any);
  const linkGenerator: any = d3
    .linkVertical()
    .x((point: any) => point.x)
    .y((point: any) => point.y);

  const edgeMeta = new Map<string, string>();
  const collectEdges = (node: TreeNode): void => {
    if (!node.children) {
      return;
    }

    for (const branch of node.children) {
      edgeMeta.set(`${node.id}->${branch.node.id}`, branch.answer);
      collectEdges(branch.node);
    }
  };
  collectEdges(visibleRoot);

  const group = svg.append("g").attr("transform", "translate(40,35)");

  group
    .selectAll("path.link-line")
    .data(root.links())
    .enter()
    .append("path")
    .attr("class", (link: any) => {
      const edgeKey = `${link.source.data.id}->${link.target.data.id}`;
      return `link-line ${pathEdges.includes(edgeKey) ? "active" : ""}`;
    })
    .attr("d", (link: any) => linkGenerator(link));

  group
    .selectAll("text.edge-label")
    .data(root.links())
    .enter()
    .append("text")
    .attr("class", "edge-label")
    .attr("x", (link: any) => (link.source.x + link.target.x) / 2)
    .attr("y", (link: any) => (link.source.y + link.target.y) / 2 - 4)
    .attr("text-anchor", "middle")
    .text((link: any) => {
      const edgeKey = `${link.source.data.id}->${link.target.data.id}`;
      return pathEdges.includes(edgeKey) ? edgeMeta.get(edgeKey) ?? "" : "";
    });

  const nodes = group
    .selectAll("g.node")
    .data(root.descendants())
    .enter()
    .append("g")
    .attr("transform", (desc: any) => `translate(${desc.x},${desc.y})`);

  nodes
    .append("circle")
    .attr("r", 14)
    .attr("class", (desc: any) => {
      const nodeData = desc.data as TreeNode;
      const activeClass = pathNodeIds.includes(nodeData.id) ? "active" : "";
      const leafClass = isLeaf(nodeData) ? "leaf" : "";
      return `node-circle ${activeClass} ${leafClass}`.trim();
    });

  nodes
    .append("text")
    .attr("class", (desc: any) => {
      const nodeData = desc.data as TreeNode;
      const active = pathNodeIds.includes(nodeData.id);
      return `node-label ${active ? "active" : "inactive"}`;
    })
    .attr("dx", 0)
    .attr("dy", 24)
    .attr("text-anchor", "middle")
    .text((desc: any) => {
      const nodeData = desc.data as TreeNode;
      const active = pathNodeIds.includes(nodeData.id);
      const isLeafNode = isLeaf(nodeData);

      if (!active && isLeafNode) {
        return "";
      }

      if (!active && desc.depth >= 2) {
        return "";
      }

      if (nodeData.prediction) {
        return nodeData.prediction;
      }

      if (!nodeData.question) {
        return nodeData.id;
      }

      return nodeData.question.length > 30 ? `${nodeData.question.slice(0, 30)}...` : nodeData.question;
    });

  nodes
    .append("title")
    .text((desc: any) => {
      const nodeData = desc.data as TreeNode;
      return nodeData.question ?? nodeData.prediction ?? nodeData.id;
    });
}

function App(): React.ReactElement {
  const trees = useMemo<DecisionTree[]>(() => treeCollection.scenarios.map((scenario) => buildScenarioTree(scenario)), []);

  const [view, setView] = useState<"index" | "explorer">("index");
  const [selectedTreeId, setSelectedTreeId] = useState<string>(trees[0]?.id ?? "");

  const selectedTree = useMemo<DecisionTree>(() => trees.find((item) => item.id === selectedTreeId) ?? trees[0], [selectedTreeId, trees]);
  const rootNode = selectedTree.root;
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(rootNode.id);

  const [currentNode, setCurrentNode] = useState<TreeNode>(rootNode);
  const [pathNodeIds, setPathNodeIds] = useState<string[]>([rootNode.id]);
  const [pathEdges, setPathEdges] = useState<string[]>([]);
  const [pathAnswers, setPathAnswers] = useState<string[]>([]);
  const [pathLabels, setPathLabels] = useState<string[]>([rootNode.question ?? rootNode.id]);
  const [infoGain, setInfoGain] = useState<string>("-");
  const [statusText, setStatusText] = useState<string>("Choose an option to continue.");

  const treeContainerRef = useRef<HTMLDivElement | null>(null);
  const currentDepth = Math.max(pathNodeIds.length - 1, 0);

  useEffect(() => {
    if (view !== "explorer") {
      return;
    }

    const container = treeContainerRef.current;
    if (!container) {
      return;
    }

    renderTreeMap(container, rootNode, pathNodeIds, pathEdges, currentDepth);

    const onResize = (): void => {
      renderTreeMap(container, rootNode, pathNodeIds, pathEdges, currentDepth);
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [view, rootNode, pathNodeIds, pathEdges, currentDepth]);

  const showPrediction = isLeaf(currentNode);

  const applyStartNode = (treeRoot: TreeNode, questionId: string): void => {
    const path = findPathToNode(treeRoot, questionId);
    if (!path) {
      setCurrentNode(treeRoot);
      setPathNodeIds([treeRoot.id]);
      setPathEdges([]);
      setPathAnswers([]);
      setPathLabels([treeRoot.question ?? treeRoot.id]);
      setInfoGain("-");
      setStatusText("Started at root question.");
      return;
    }

    setCurrentNode(path.targetNode);
    setPathNodeIds(path.nodeIds);
    setPathEdges(path.edgeIds);
    setPathAnswers(path.answerTrail);
    setPathLabels(buildPathLabels(treeRoot, path.nodeIds));
    setInfoGain("-");
    setStatusText("Started from selected question.");
  };

  const enterExplorer = (treeId: string, questionId: string): void => {
    const tree = trees.find((item) => item.id === treeId) ?? trees[0];
    setSelectedTreeId(tree.id);
    setSelectedQuestionId(questionId);
    applyStartNode(tree.root, questionId);
    setView("explorer");
  };

  const backToIndex = (): void => {
    setView("index");
  };

  const handleAnswer = (branch: Branch): void => {
    const previousEntropy = currentNode.entropy;
    const gain = (previousEntropy - branch.node.entropy).toFixed(2);

    setCurrentNode(branch.node);
    setPathNodeIds((prev: string[]) => [...prev, branch.node.id]);
    setPathEdges((prev: string[]) => [...prev, `${currentNode.id}->${branch.node.id}`]);
    setPathAnswers((prev: string[]) => [...prev, branch.answer]);
    setPathLabels((prev: string[]) => [...prev, branch.node.question ?? branch.node.prediction ?? branch.node.id]);
    setInfoGain(gain);
    setStatusText("Answer recorded. Continue with next question.");
  };

  const resetFromSelection = (): void => {
    applyStartNode(rootNode, selectedQuestionId);
  };

  if (view === "index") {
    return (
      <div className="app-shell index-shell">
        <header className="topbar glass">
          <div>
            <h1>Decision Tree Explorer</h1>
            <p>Index Page - Select your question set and starting question</p>
          </div>
        </header>

        <main className="index-layout glass">
          <h2>Choose 1 of 10 Questions</h2>
          <div className="question-list">
            {trees.map((tree, index) => {
              const rootQuestion = tree.root.question ?? `Question ${index + 1}`;
              return (
                <div className="question-item" key={tree.id}>
                  <p className="question-item-index">Question {index + 1}</p>
                  <h3>{rootQuestion}</h3>
                  <p className="question-item-subtitle">Set: {tree.title}</p>
                  <button className="btn btn-primary" onClick={() => enterExplorer(tree.id, tree.root.id)}>
                    Start This Question
                  </button>
                </div>
              );
            })}
          </div>

          <div className="index-info-grid">
            <div className="stat-card">
              <p>Question Sets</p>
              <strong>{trees.length}</strong>
            </div>
            <div className="stat-card">
              <p>Depth (Per Set)</p>
              <strong>{flattenDepth(trees[0].root)}</strong>
            </div>
            <div className="stat-card">
              <p>Question Nodes (Per Set)</p>
              <strong>{countQuestions(trees[0].root)}</strong>
            </div>
            <div className="stat-card">
              <p>Minimum Design Depth</p>
              <strong>{REQUIRED_LEVELS}</strong>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar glass">
        <div>
          <h1>Interactive Decision Tree Explorer</h1>
          <p>{selectedTree.title}</p>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-secondary" onClick={backToIndex}>
            Exit to Index
          </button>
          <button className="btn btn-secondary" onClick={resetFromSelection}>
            Restart from Selected Question
          </button>
        </div>
      </header>

      <main className="main-layout explorer-layout">
        <section className="left-pane explorer-left">
          <div className="glass pane-card">
            <h2>Current Decision Node</h2>
            <div className={`node-focus ${showPrediction ? "leaf" : "question"}`}>
              <p className="node-focus-label">{showPrediction ? "Prediction" : "Current Question"}</p>
              <h3>{showPrediction ? currentNode.prediction : currentNode.question}</h3>
            </div>

            <div className="answers">
              {!showPrediction &&
                currentNode.children?.map((branch) => (
                  <button key={`${currentNode.id}-${branch.node.id}`} className="btn btn-primary" onClick={() => handleAnswer(branch)}>
                    {branch.answer}
                  </button>
                ))}
            </div>
          </div>

          <div className="glass pane-card stats-panel">
            <h2>Session Stats</h2>
            <div className="stats-grid">
              <div className="stat-card">
                <p>Current Entropy</p>
                <strong>{currentNode.entropy.toFixed(2)}</strong>
              </div>
              <div className="stat-card">
                <p>Current Gini</p>
                <strong>{currentNode.gini.toFixed(2)}</strong>
              </div>
              <div className="stat-card accent">
                <p>Information Gain (Last Step)</p>
                <strong>{infoGain}</strong>
              </div>
              <div className="stat-card">
                <p>Current Depth</p>
                <strong>{currentDepth}</strong>
              </div>
            </div>

            <p className="status">{statusText}</p>

            <div className={`prediction ${showPrediction ? "" : "hidden"}`}>
              <p>Prediction Confidence</p>
              <h3>{currentNode.confidence ?? "Unknown"}</h3>
            </div>

            <div className="question-index-block history-block">
              <p className="label">What You Chose</p>
              <div className="history-list">
                {pathAnswers.length === 0 ? (
                  <p>No answer selected yet.</p>
                ) : (
                  pathAnswers.map((answer, index) => (
                    <p key={`${answer}-${index}`}>
                      Step {index + 1}: {answer}
                    </p>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="right-pane glass explorer-map-pane">
          <h2>Decision Tree Map</h2>
          <div className="pane-title-row">
            <div className="legend">
              <span>
                <i className="dot inactive"></i> Inactive
              </span>
              <span>
                <i className="dot active"></i> Active Path
              </span>
              <span>
                <i className="dot leaf"></i> Leaf
              </span>
            </div>
          </div>
          <div id="treeContainer" ref={treeContainerRef}></div>
        </section>
      </main>
    </div>
  );
}

const rootContainer = document.getElementById("root");
if (!rootContainer) {
  throw new Error("Missing #root container");
}

createRoot(rootContainer).render(<App />);
