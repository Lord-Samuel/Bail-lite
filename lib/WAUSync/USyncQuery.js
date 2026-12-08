import { getBinaryNodeChild } from '../WABinary/index.js';
import { USyncBotProfileProtocol } from './Protocols/UsyncBotProfileProtocol.js';
import { USyncLIDProtocol } from './Protocols/UsyncLIDProtocol.js';
import { USyncContactProtocol, USyncDeviceProtocol, USyncDisappearingModeProtocol, USyncStatusProtocol, USyncUsernameProtocol } from './Protocols/index.js';
import { USyncUser } from './USyncUser.js';
export class USyncQuery {
    constructor() {
        this.protocols = [];
        this.users = [];
        this.context = 'interactive';
        this.mode = 'query';
    }
    addProtocol(protocol) {
        // calling a with*Protocol() twice used to emit that query element twice
        if (!this.protocols.some(p => p.name === protocol.name)) {
            this.protocols.push(protocol);
        }
    }
    withMode(mode) {
        this.mode = mode;
        return this;
    }
    withContext(context) {
        this.context = context;
        return this;
    }
    withUser(user) {
        this.users.push(user);
        return this;
    }
    parseUSyncQueryResult(result) {
        if (result?.attrs?.type !== 'result') {
            return;
        }
        const protocolMap = Object.fromEntries(this.protocols.map(protocol => {
            // bound: a parser that reads `this` used to run with `this === undefined`
            return [protocol.name, protocol.parser.bind(protocol)];
        }));
        const queryResult = {
            // TODO: implement errors etc.
            list: [],
            sideList: []
        };
        const usyncNode = getBinaryNodeChild(result, 'usync');
        //TODO: implement error backoff, refresh etc.
        //TODO: see if there are any errors in the result node
        //const resultNode = getBinaryNodeChild(usyncNode, 'result')
        const listNode = usyncNode ? getBinaryNodeChild(usyncNode, 'list') : undefined;
        if (listNode?.content && Array.isArray(listNode.content)) {
            queryResult.list = listNode.content.reduce((acc, node) => {
                const id = node?.attrs?.jid;
                if (id) {
                    const data = Array.isArray(node?.content)
                        ? Object.fromEntries(node.content
                            .map(content => {
                            const protocol = content.tag;
                            const parser = protocolMap[protocol];
                            if (parser) {
                                try {
                                    return [protocol, parser(content)];
                                }
                                catch {
                                    // one user's error node (assertNodeErrorFree) used to throw out of the
                                    // whole query and discard every other user's result; skip just this entry
                                    return [protocol, null];
                                }
                            }
                            else {
                                return [protocol, null];
                            }
                        })
                            .filter(([, b]) => b != null))
                        : {};
                    acc.push({ ...data, id });
                }
                return acc;
            }, []);
        }
        //TODO: implement side list
        //const sideListNode = getBinaryNodeChild(usyncNode, 'side_list')
        return queryResult;
    }
    withDeviceProtocol() {
        this.addProtocol(new USyncDeviceProtocol());
        return this;
    }
    withContactProtocol() {
        this.addProtocol(new USyncContactProtocol());
        return this;
    }
    withStatusProtocol() {
        this.addProtocol(new USyncStatusProtocol());
        return this;
    }
    withDisappearingModeProtocol() {
        this.addProtocol(new USyncDisappearingModeProtocol());
        return this;
    }
    withBotProfileProtocol() {
        this.addProtocol(new USyncBotProfileProtocol());
        return this;
    }
    withLIDProtocol() {
        this.addProtocol(new USyncLIDProtocol());
        return this;
    }
    withUsernameProtocol() {
        this.addProtocol(new USyncUsernameProtocol());
        return this;
    }
}
