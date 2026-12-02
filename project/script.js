const btn = document.getElementById('generate');
    const container = document.getElementById('ideas-container');
    const statusEl = document.getElementById('status');
    const modal = document.getElementById('saved-modal');
    const savedList = document.getElementById('saved-list');
    const viewSaved = document.getElementById('view-saved');
    const closeModal = document.getElementById('close-modal');
    let savedIdeas = JSON.parse(localStorage.getItem('savedIdeas') || '[]');

    async function fetchIdeas(topic, level) {
  try {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization:  `Bearer ${process.env.OPENAI_API_KEY}`
       },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a creative AI project idea generator.' },
          { role: 'user', content: `Generate 5 ${level} AI project ideas in ${topic}. Each should have a title and 2-line description.` }
        ]
      })
    });

    if (!resp.ok) throw new Error('API failed');

    const data = await resp.json();
    return data.choices[0].message.content;

  } catch {
    return `
1. Smart ${topic} Analyzer — An AI system that analyzes ${topic} data.
2. ${topic} Assistant Bot — AI chatbot for ${topic}.
3. ${topic} Predictor — Predict outcomes using ${topic} datasets.
4. ${topic} Dashboard — Visualize ${topic} metrics.
5. ${topic} Recommender — Suggest improvements using AI.
`;
  }
}

    function renderIdeas(text) {
      container.innerHTML = '';
      const ideas = text.split(/\d+\.\s/).filter(Boolean).slice(1, 6);
      ideas.forEach((idea) => {
        const [titleLine, ...descLines] = idea.trim().split('—');
        const title = titleLine.trim();
        const desc = descLines.join('—').trim();
        const card = document.createElement('div');
        card.className = 'idea-card';
        card.innerHTML = `
          <div>
            <div class="idea-title">${title}</div>
            <div class="idea-desc">${desc}</div>
          </div>
          <div class="idea-actions">
            <button class="ghost save">Save</button>
            <button class="ghost details">More Details</button>
          </div>`;
        card.querySelector('.save').addEventListener('click', () => saveIdea(title, desc));
        card.querySelector('.details').addEventListener('click', () => getDetails(title, desc));
        container.appendChild(card);
      });
    }

    function saveIdea(title, desc) {
      if (!savedIdeas.some(i => i.title === title)) {
        savedIdeas.push({ title, desc });
        localStorage.setItem('savedIdeas', JSON.stringify(savedIdeas));
        alert('Idea saved!');
      } else alert('Already saved!');
    }

    async function getDetails(title, desc) {
      statusEl.textContent = `🔍 Getting more details for "${title}"...`;
      try {
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
              Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: 'You are an AI project explainer.' },
              { role: 'user', content: `Give detailed explanation, goals, and tech stack for this project: ${title} — ${desc}` }
            ]
          })
        });
        const data = await resp.json();
        alert(data.choices[0].message.content);
      } catch {
        alert(`Detailed breakdown for "${title}":\n\nGoal: Build ${title} using ${desc}\nTech Stack: Python, TensorFlow, JS Frontend.`);
      } finally {
        statusEl.textContent = '';
      }
    }

    // Saved ideas modal
    function openModal() {
      renderSavedIdeas();
      modal.classList.add('active');
    }
    function closeSavedModal() {
      modal.classList.remove('active');
    }

    function renderSavedIdeas() {
      savedList.innerHTML = '';
      if (savedIdeas.length === 0) {
        savedList.innerHTML = `<p class="muted">No saved ideas yet.</p>`;
        return;
      }
      savedIdeas.forEach((idea, index) => {
        const div = document.createElement('div');
        div.className = 'idea-card';
        div.innerHTML = `
          <div>
            <div class="idea-title">${idea.title}</div>
            <div class="idea-desc">${idea.desc}</div>
          </div>
          <div class="idea-actions">
            <button class="ghost details">More Details</button>
            <button class="ghost danger">Delete</button>
          </div>`;
        div.querySelector('.details').addEventListener('click', () => getDetails(idea.title, idea.desc));
        div.querySelector('.danger').addEventListener('click', () => deleteIdea(index));
        savedList.appendChild(div);
      });
    }

    function deleteIdea(index) {
      if (confirm('Delete this idea?')) {
        savedIdeas.splice(index, 1);
        localStorage.setItem('savedIdeas', JSON.stringify(savedIdeas));
        renderSavedIdeas();
      }
    }

    btn.addEventListener('click', async () => {
      const topic = document.getElementById('topic').value.trim();
      const level = document.getElementById('difficulty').value;
      if (!topic) return alert('Please enter a topic first.');
      statusEl.textContent = '⚙️ Generating ideas...';
      const ideasText = await fetchIdeas(topic, level);
      renderIdeas(ideasText);
      statusEl.textContent = '';
    });

    viewSaved.addEventListener('click', openModal);
    closeModal.addEventListener('click', closeSavedModal);