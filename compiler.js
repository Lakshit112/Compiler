'use strict';

function tokenizer(input) {
  let current = 0;
  let tokens = [];

  while (current < input.length) {
    let char = input[current];

    let WHITESPACE = /\s/;
    if (WHITESPACE.test(char)) {
      current++;
      continue;
    }

    if (char === '(') {
      tokens.push({ type: 'paren', value: '(' });
      current++;
      continue;
    }

    if (char === ')') {
      tokens.push({ type: 'paren', value: ')' });
      current++;
      continue;
    }

    let IFSTATEMENT = 'if';
    if (input.slice(current, current + IFSTATEMENT.length) === IFSTATEMENT) {
      tokens.push({ type: 'keyword', value: 'if' });
      current += IFSTATEMENT.length;
      continue;
    }

    let WHILELOOP = 'while';
    if (input.slice(current, current + WHILELOOP.length) === WHILELOOP) {
      tokens.push({ type: 'keyword', value: 'while' });
      current += WHILELOOP.length;
      continue;
    }

    let OPERATORS = /[+\-*/]/;
    if (OPERATORS.test(char)) {
      tokens.push({ type: 'operator', value: char });
      current++;
      continue;
    }

    let NUMBERS = /[0-9]/;
    if (NUMBERS.test(char)) {
      let value = '';
      while (NUMBERS.test(char)) {
        value += char;
        char = input[++current];
      }
      tokens.push({ type: 'number', value });
      continue;
    }

    if (char === '"') {
      let value = '';
      char = input[++current];
      while (char !== '"') {
        value += char;
        char = input[++current];
      }
      char = input[++current];
      tokens.push({ type: 'string', value });
      continue;
    }

    let LETTERS = /[a-z]/i;
    if (LETTERS.test(char)) {
      let value = '';
      while (LETTERS.test(char)) {
        value += char;
        char = input[++current];
      }
      tokens.push({ type: 'name', value });
      continue;
    }

    throw new TypeError('I don\'t know what this character is: ' + char);
  }

  return tokens;
}

function parser(tokens) {
  let current = 0;

  function walk() {
    let token = tokens[current];
    
    if (!token) return null;

    if (token.type === 'number') {
      current++;
      return { type: 'NumberLiteral', value: token.value };
    }

    if (token.type === 'string') {
      current++;
      return { type: 'StringLiteral', value: token.value };
    }

    if (token.type === 'name') {
      current++;
      return { type: 'Identifier', name: token.value };
    }
    
    if (token.type === 'paren' && token.value === '(') {
        current++; // Skip the '('
        token = tokens[current];
        
        if (token.type === 'keyword' && token.value === 'if') {
            let node = { type: 'IfStatement', test: null, consequent: null };
            current++; // Skip the 'if' keyword
            node.test = walk(); // Parse the condition
            node.consequent = walk(); // Parse the consequent
            
            // Now check for the closing parenthesis
            if (!tokens[current] || tokens[current].value !== ')') {
              throw new TypeError("Expected a closing parenthesis for the if statement.");
            }
            current++; // Skip the ')'
            return node;
        }

        if (token.type === 'keyword' && token.value === 'while') {
            let node = { type: 'WhileStatement', test: null, body: null };
            current++; 
            node.test = walk(); // Parse the condition
            node.body = walk(); // Parse the body
            
           
            if (!tokens[current] || tokens[current].value !== ')') {
              throw new TypeError("Expected a closing parenthesis for the while statement.");
            }
            current++; 
            return node;
        }

        if (token.type === 'name' || token.type === 'operator') {
            let node = { type: 'CallExpression', name: token.value, params: [] };
            current++; 
            while (tokens[current] && (tokens[current].type !== 'paren' || tokens[current].value !== ')')) {
                node.params.push(walk());
            }
            if (!tokens[current] || tokens[current].value !== ')') {
                throw new TypeError("Expected a closing parenthesis for the CallExpression.");
            }
            current++; 
            return node;
        }
        
        throw new TypeError(`Unexpected token '${token.value}' with type '${token.type}' inside parentheses`);
    }

    throw new TypeError(`Unexpected token '${token.value}' with type '${token.type}'`);
  }

  let ast = { type: 'Program', body: [] };
  while (current < tokens.length) {
    let node = walk();
    if (node) ast.body.push(node);
  }
  return ast;
}

function transformer(ast) {
  function transformNode(node, parent) {
    if (!node) return null;

    switch (node.type) {
      case 'NumberLiteral':
      case 'StringLiteral':
        return { type: node.type, value: node.value };
      case 'Identifier':
        return { type: 'Identifier', name: node.name };
      case 'CallExpression':
        const operatorNodes = ['+', '-', '*', '/'];
        let transformedNode;
        if (operatorNodes.includes(node.name)) {
          transformedNode = {
            type: 'BinaryExpression',
            operator: node.name,
            left: transformNode(node.params[0], node),
            right: transformNode(node.params[1], node)
          };
        } else {
          transformedNode = {
            type: 'CallExpression',
            callee: { type: 'Identifier', name: node.name },
            arguments: node.params.map(p => transformNode(p, node))
          };
        }
        
        if (parent && parent.type !== 'CallExpression' && parent.type !== 'IfStatement' && parent.type !== 'WhileStatement') {
          return { type: 'ExpressionStatement', expression: transformedNode };
        }
        return transformedNode;

      case 'IfStatement':
        return {
          type: 'IfStatement',
          test: transformNode(node.test, node),
          consequent: transformNode(node.consequent, node)
        };

      case 'WhileStatement':
        return {
          type: 'WhileStatement',
          test: transformNode(node.test, node),
          body: transformNode(node.body, node)
        };

      case 'Program':
        return {
          type: 'Program',
          body: node.body.map(n => transformNode(n, node)).filter(n => n !== null)
        };
      default:
        throw new TypeError(node.type);
    }
  }
  return transformNode(ast, null);
}

function codeGenerator(node) {
  if (!node) return '';

  switch (node.type) {
    case 'Program':
      return node.body.map(codeGenerator).join('\n');
    case 'ExpressionStatement':
      return codeGenerator(node.expression) + ';';
    case 'WhileStatement':
      return `while (${codeGenerator(node.test)}) { ${codeGenerator(node.body)} }`;
    case 'CallExpression':
      return (
        codeGenerator(node.callee) +
        '(' +
        node.arguments.map(codeGenerator).join(', ') +
        ')'
      );
    case 'BinaryExpression':
      return `(${codeGenerator(node.left)} ${node.operator} ${codeGenerator(node.right)})`;
    case 'Identifier':
      return node.name;
    case 'NumberLiteral':
      return node.value;
    case 'StringLiteral':
      return '"' + node.value + '"';
    case 'IfStatement':
      return `if (${codeGenerator(node.test)}) { ${codeGenerator(node.consequent)} }`;
    default:
      throw new TypeError(node.type);
  }
}

function compiler(input) {
  let tokens = tokenizer(input);
  let ast = parser(tokens);
  let newAst = transformer(ast);
  let output = codeGenerator(newAst);
  return output;
}

console.log('--- IF Statement ---');
console.log(compiler('(if (add 1 1) (+ 4 2))'));
console.log('--- WHILE Loop ---');
console.log(compiler('(while (subtract 5 1) (print "hello"))'));
console.log('--- Nested Expression ---');
console.log(compiler('(if (lessThan 10 (+ 2 8)) (add 1 1))'));