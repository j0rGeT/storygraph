from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import os
from character_extractor import CharacterRelationshipExtractor

app = Flask(__name__)
CORS(app)

# 初始化字符关系提取器
extractor = CharacterRelationshipExtractor()

@app.route('/')
def index():
    """主页面"""
    return render_template('index.html')

@app.route('/api/extract', methods=['POST'])
def extract_relationships():
    """提取人物关系API"""
    try:
        data = request.get_json()
        text = data.get('text', '')
        
        if not text.strip():
            return jsonify({'error': '文本不能为空'}), 400
        
        # 处理文本并提取关系
        result = extractor.get_graph_data(text)
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/health')
def health():
    """健康检查"""
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    # 确保模板目录存在
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static', exist_ok=True)
    
    app.run(debug=True, host='0.0.0.0', port=8000)