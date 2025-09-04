let graphData = null;
let simulation = null;
let linkedByIndex = {};
let zoomBehavior = null;

// 分析文本函数
async function analyzeText() {
    const textArea = document.getElementById('novel-text');
    const text = textArea.value.trim();
    
    if (!text) {
        showError('请输入小说文本');
        return;
    }
    
    // 显示加载状态
    setLoadingState(true);
    hideError();
    
    try {
        const response = await fetch('/api/extract', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text: text })
        });
        
        const result = await response.json();
        
        if (result.success) {
            graphData = result.data;
            drawGraph(graphData);
            displayCharacterInfo(graphData);
            
            // 显示控制按钮和提示
            document.getElementById('reset-zoom-btn').style.display = 'inline-block';
            document.getElementById('restart-simulation-btn').style.display = 'inline-block';
            document.getElementById('interaction-tips').style.display = 'block';
        } else {
            showError(result.error || '分析失败');
        }
        
    } catch (error) {
        console.error('Error:', error);
        showError('网络错误，请重试');
    } finally {
        setLoadingState(false);
    }
}

// 设置加载状态
function setLoadingState(loading) {
    const btn = document.getElementById('analyze-btn');
    const btnText = document.getElementById('btn-text');
    const loadingText = document.getElementById('loading');
    
    btn.disabled = loading;
    btnText.style.display = loading ? 'none' : 'inline';
    loadingText.style.display = loading ? 'inline' : 'none';
}

// 显示错误信息
function showError(message) {
    const errorDiv = document.getElementById('error-message');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
}

// 隐藏错误信息
function hideError() {
    const errorDiv = document.getElementById('error-message');
    errorDiv.style.display = 'none';
}

// 检查两个节点是否连接
function isConnected(a, b) {
    return linkedByIndex[a.id + "," + b.id] || linkedByIndex[b.id + "," + a.id] || a.id === b.id;
}

// 显示节点详细信息
function showNodeDetails(nodeData) {
    const characterCards = document.querySelectorAll('.character-card');
    characterCards.forEach(card => {
        card.classList.remove('highlighted');
        if (card.querySelector('.character-name').textContent === nodeData.name) {
            card.classList.add('highlighted');
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    });
}

// 绘制关系图
function drawGraph(data) {
    // 清除之前的图
    d3.select("#graph-svg").selectAll("*").remove();
    document.getElementById('graph-placeholder').style.display = 'none';
    
    // 构建连接索引
    linkedByIndex = {};
    data.links.forEach(d => {
        linkedByIndex[d.source + "," + d.target] = 1;
        linkedByIndex[d.target + "," + d.source] = 1;
    });
    
    const svg = d3.select("#graph-svg");
    const width = +svg.style("width").replace("px", "");
    const height = +svg.style("height").replace("px", "");
    
    // 添加缩放和平移功能
    zoomBehavior = d3.zoom()
        .scaleExtent([0.1, 4])
        .on("zoom", function(event) {
            container.attr("transform", event.transform);
        });
    
    svg.call(zoomBehavior);
    
    // 创建容器组
    const container = svg.append("g");
    
    // 创建力导向图
    simulation = d3.forceSimulation(data.nodes)
        .force("link", d3.forceLink(data.links).id(d => d.id).distance(120))
        .force("charge", d3.forceManyBody().strength(-400))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force("collision", d3.forceCollide().radius(40));
    
    // 创建连线
    const link = container.append("g")
        .attr("class", "links")
        .selectAll("line")
        .data(data.links)
        .enter().append("line")
        .attr("class", "link")
        .style("stroke", "#999")
        .style("stroke-opacity", 0.6)
        .style("stroke-width", 2);
    
    // 创建节点
    const node = container.append("g")
        .attr("class", "nodes")
        .selectAll("g")
        .data(data.nodes)
        .enter().append("g")
        .attr("class", "node")
        .call(d3.drag()
            .on("start", dragstarted)
            .on("drag", dragged)
            .on("end", dragended));
    
    // 节点圆圈
    node.append("circle")
        .attr("r", 30)
        .style("fill", (d, i) => d3.schemeCategory10[i % 10])
        .style("stroke", "#fff")
        .style("stroke-width", 2);
    
    // 节点文本
    node.append("text")
        .attr("class", "node-text")
        .attr("dy", ".35em")
        .style("font-size", "12px")
        .style("font-weight", "bold")
        .style("text-anchor", "middle")
        .style("pointer-events", "none")
        .style("fill", "#2d3748")
        .text(d => d.name);
    
    // 创建工具提示
    const tooltip = d3.select("body").append("div")
        .attr("class", "tooltip")
        .style("opacity", 0);
    
    // 节点事件
    node.on("mouseover", function(event, d) {
        // 鼠标悬停效果
        tooltip.transition().duration(200).style("opacity", .9);
        tooltip.html(`<strong>${d.name}</strong><br/>${d.description}`)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        
        // 高亮当前节点
        d3.select(this).select("circle")
            .style("stroke-width", 4)
            .style("stroke", "#ff6b6b")
            .style("filter", "drop-shadow(0 0 10px rgba(255, 107, 107, 0.5))");
        
        // 高亮相关连线
        link.style("stroke", function(l) {
            return l.source === d || l.target === d ? "#ff6b6b" : "#999";
        })
        .style("stroke-width", function(l) {
            return l.source === d || l.target === d ? 4 : 2;
        })
        .style("stroke-opacity", function(l) {
            return l.source === d || l.target === d ? 1 : 0.3;
        });
        
        // 高亮相关节点
        node.select("circle").style("opacity", function(n) {
            return isConnected(d, n) ? 1 : 0.3;
        });
        
        node.select("text").style("opacity", function(n) {
            return isConnected(d, n) ? 1 : 0.3;
        });
    })
    .on("mouseout", function(d) {
        // 恢复默认状态
        tooltip.transition().duration(500).style("opacity", 0);
        
        d3.select(this).select("circle")
            .style("stroke-width", 2)
            .style("stroke", "#fff")
            .style("filter", "none");
        
        // 恢复连线样式
        link.style("stroke", "#999")
            .style("stroke-width", 2)
            .style("stroke-opacity", 0.6);
        
        // 恢复节点透明度
        node.select("circle").style("opacity", 1);
        node.select("text").style("opacity", 1);
    })
    .on("click", function(event, d) {
        // 点击节点效果
        event.stopPropagation();
        
        // 移除之前的选中状态
        node.select("circle").classed("selected", false);
        
        // 添加选中状态
        d3.select(this).select("circle").classed("selected", true);
        
        // 显示详细信息
        showNodeDetails(d);
        
        // 添加点击动画效果
        d3.select(this).select("circle")
            .transition()
            .duration(200)
            .attr("r", 35)
            .transition()
            .duration(200)
            .attr("r", 30);
    });
    
    // 连线事件
    link.on("mouseover", function(event, d) {
        tooltip.transition().duration(200).style("opacity", .9);
        tooltip.html(`<strong>${d.relationship}</strong><br/>${d.description}`)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        
        d3.select(this)
            .style("stroke-opacity", 1)
            .style("stroke-width", 4);
    })
    .on("mouseout", function(d) {
        tooltip.transition().duration(500).style("opacity", 0);
        d3.select(this)
            .style("stroke-opacity", 0.6)
            .style("stroke-width", 2);
    });
    
    // 点击空白区域取消选择
    svg.on("click", function() {
        node.select("circle").classed("selected", false);
        
        // 取消高亮所有人物卡片
        const characterCards = document.querySelectorAll('.character-card');
        characterCards.forEach(card => {
            card.classList.remove('highlighted');
        });
    });
    
    // 更新位置
    simulation.on("tick", () => {
        link
            .attr("x1", d => d.source.x)
            .attr("y1", d => d.source.y)
            .attr("x2", d => d.target.x)
            .attr("y2", d => d.target.y);
        
        node.attr("transform", d => `translate(${d.x},${d.y})`);
    });
}

// 拖拽事件
function dragstarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x;
    d.fy = d.y;
}

function dragged(event, d) {
    d.fx = event.x;
    d.fy = event.y;
}

function dragended(event, d) {
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null;
    d.fy = null;
}

// 显示人物信息
function displayCharacterInfo(data) {
    const charactersDiv = document.getElementById('characters-list');
    const relationshipsDiv = document.getElementById('relationships-list');
    
    // 清除之前的内容
    charactersDiv.innerHTML = '';
    relationshipsDiv.innerHTML = '';
    
    // 显示人物信息
    data.characters.forEach(char => {
        const charDiv = document.createElement('div');
        charDiv.className = 'character-card';
        charDiv.innerHTML = `
            <div class="character-name">${char.name}</div>
            <div class="character-description">${char.description}</div>
        `;
        charactersDiv.appendChild(charDiv);
    });
    
    // 显示关系信息
    data.relationships.forEach(rel => {
        const relDiv = document.createElement('div');
        relDiv.className = 'relationship-card';
        relDiv.innerHTML = `
            <div class="relationship-title">${rel.source} ← ${rel.relationship} → ${rel.target}</div>
            <div class="relationship-description">${rel.description}</div>
        `;
        relationshipsDiv.appendChild(relDiv);
    });
}

// 重置缩放视图
function resetZoom() {
    if (zoomBehavior) {
        d3.select("#graph-svg")
            .transition()
            .duration(500)
            .call(zoomBehavior.transform, d3.zoomIdentity);
    }
}

// 重启仿真
function restartSimulation() {
    if (simulation) {
        simulation.alpha(1).restart();
    }
}

// 页面加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
    // 支持Enter键提交
    document.getElementById('novel-text').addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'Enter') {
            analyzeText();
        }
    });
    
    // 示例文本
    const exampleTexts = [
        "张三是一个年轻的剑客，他的师父是李四。李四教导张三武艺多年。王五是张三的好友，他们经常一起练武。小红是村里的医师，她经常为受伤的武者疗伤，与张三和王五都很熟悉。",
        "小明是班长，他和同桌小红是好朋友。小红喜欢小强，但小强却喜欢班花小丽。老师王老师很关心小明的学习。",
        "武当掌门张三丰收了两个徒弟：张无忌和宋远桥。张无忌后来成为明教教主，与峨眉派掌门周芷若有情感纠葛。宋远桥是武当七侠之一，与少林方丈空闻大师是老友。"
    ];
    
    // 随机设置示例文本
    const randomExample = exampleTexts[Math.floor(Math.random() * exampleTexts.length)];
    document.getElementById('novel-text').placeholder = `请在这里粘贴小说文本...\n\n示例：\n${randomExample}`;
});